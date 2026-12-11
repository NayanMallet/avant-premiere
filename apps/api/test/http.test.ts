import { describe, expect, it } from "vitest";

import { LIMITES_PAR_DEFAUT } from "../src/application.js";
import { CATALOGUE_PROBLEMES } from "../src/http/catalogue-problemes.js";
import { accepteJson } from "../src/http/securite.js";

import { creerApi, ORIGINE_WEB, problemeDe, TYPE, verifierContrat } from "./outils.js";

describe("gardes communes", () => {
  it("403 acces-refuse : une requête qui modifie depuis une origine inconnue (CSRF)", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({
      method: "POST",
      url: "/v1/sessions/liens",
      headers: { origin: "https://pirate.example" },
      payload: { email: "nayan@example.com" },
    });

    expect(reponse.statusCode).toBe(403);
    expect(problemeDe(reponse).type).toBe(TYPE("acces-refuse"));
  });

  it("laisse passer l'origine de l'application web, et une lecture d'où qu'elle vienne", async () => {
    const { application } = await creerApi();

    const ecriture = await application.inject({
      method: "POST",
      url: "/v1/sessions/liens",
      headers: { origin: ORIGINE_WEB },
      payload: { email: "nayan@example.com" },
    });
    const lecture = await application.inject({
      method: "GET",
      url: "/v1/sante",
      headers: { origin: "https://ailleurs.example" },
    });

    expect(ecriture.statusCode).toBe(202);
    expect(lecture.statusCode).toBe(200);
  });

  it("CORS : autorise l'application web avec ses cookies, et elle seule", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({
      method: "GET",
      url: "/v1/sante",
      headers: { origin: ORIGINE_WEB },
    });
    const autre = await application.inject({
      method: "GET",
      url: "/v1/sante",
      headers: { origin: "https://ailleurs.example" },
    });

    expect(reponse.headers["access-control-allow-origin"]).toBe(ORIGINE_WEB);
    expect(reponse.headers["access-control-allow-credentials"]).toBe("true");
    expect(autre.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("pose les en-têtes de sécurité (helmet)", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "GET", url: "/v1/sante" });

    expect(reponse.headers["x-content-type-options"]).toBe("nosniff");
    expect(reponse.headers["strict-transport-security"]).toBeDefined();
    expect(reponse.headers["x-powered-by"]).toBeUndefined();
  });

  it("comprend l'en-tête Accept", () => {
    expect(accepteJson(undefined)).toBe(true);
    expect(accepteJson("application/json, text/plain;q=0.5")).toBe(true);
    expect(accepteJson("*/*")).toBe(true);
    expect(accepteJson("text/html")).toBe(false);
  });
});

describe("chemins et méthodes", () => {
  it("404 ressource-introuvable : chemin inconnu", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "GET", url: "/v1/inconnu" });

    expect(reponse.statusCode).toBe(404);
    expect(reponse.headers["content-type"]).toContain("application/problem+json");
  });

  it("404 pour les opérations V2 documentées mais non exposées (OWASP API9)", async () => {
    const { application } = await creerApi();

    const essais = [
      { method: "POST", url: "/v1/abonnements" },
      { method: "GET", url: "/v1/comptes/moi/notifications" },
      { method: "GET", url: "/v1/comptes/moi/sessions" },
      { method: "GET", url: "/v1/sons/so_01jfq8m4w6x2t9r3k5n7p00012/telechargement" },
      { method: "POST", url: "/v1/soirees-ecoute" },
    ] as const;
    for (const essai of essais) {
      const reponse = await application.inject({ ...essai, headers: { origin: ORIGINE_WEB } });
      expect(reponse.statusCode, `${essai.method} ${essai.url}`).toBe(404);
    }
  });

  it("405 methode-non-autorisee, avec l'en-tête Allow", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "PUT", url: "/v1/sessions/courante" });

    expect(reponse.statusCode).toBe(405);
    expect(reponse.headers.allow).toBe("DELETE");
    expect(problemeDe(reponse).type).toBe(TYPE("methode-non-autorisee"));
  });

  it("405 aussi pour QUERY sans Content-Type, qui échoue avant le routage (M7)", async () => {
    const { application } = await creerApi();

    const connu = await application.inject({ method: "QUERY", url: "/v1/sante" });
    expect(connu.statusCode).toBe(405);
    expect(connu.headers.allow).toBe("GET");
    const inconnu = await application.inject({ method: "QUERY", url: "/v1/nulle-part" });
    expect(inconnu.statusCode).toBe(404);
  });

  it("404 pour un paramètre de chemin démesuré, pas de 414 hors contrat (M7)", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "GET", url: `/v1/sons/${"s".repeat(300)}` });
    expect(reponse.statusCode).toBe(404);
    expect(problemeDe(reponse).type).toBe(TYPE("ressource-introuvable"));
  });

  it("chaque erreur porte l'identifiant de la requête dans instance", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "GET", url: "/v1/comptes/moi" });

    expect(reponse.json<{ instance: string }>().instance).toMatch(/^urn:uuid:[0-9a-f-]{36}$/u);
  });
});

describe("limites de débit", () => {
  it("429 trop-de-requetes avec Retry-After et les en-têtes RateLimit-*", async () => {
    const { application } = await creerApi({
      globale: { max: 1000, fenetreMs: 60_000 },
      renforcees: { demanderLienConnexion: { max: 2, fenetreMs: 60_000 } },
    });
    const demander = () =>
      application.inject({
        method: "POST",
        url: "/v1/sessions/liens",
        payload: { email: "x@example.com" },
      });

    const premiere = await demander();
    await demander();
    const troisieme = await demander();

    expect(premiere.headers["ratelimit-limit"]).toBe("2");
    expect(troisieme.statusCode).toBe(429);
    expect(troisieme.headers["retry-after"]).toBeDefined();
    expect(problemeDe(troisieme).type).toBe(TYPE("trop-de-requetes"));
    verifierContrat("demanderLienConnexion", troisieme);
  });

  it("renforce les limites sur l'inscription, la connexion, les liens, les invités, les commentaires et la sécurité du compte", () => {
    expect(Object.keys(LIMITES_PAR_DEFAUT.renforcees).sort()).toEqual([
      "changerEmail",
      "changerMotDePasse",
      "commenterSon",
      "confirmerEmail",
      "creerCompte",
      "creerInvite",
      "demanderExport",
      "demanderLienConnexion",
      "demanderNouveauLien",
      "ouvrirSession",
      "utiliserLienConnexion",
    ]);
  });
});

describe("supervision (lignes 77 et 78)", () => {
  it("200 : le service répond", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "GET", url: "/v1/sante" });

    expect(reponse.json()).toEqual({ statut: "ok" });
    verifierContrat("lireSante", reponse);
  });

  it("200 : toutes les dépendances répondent", async () => {
    const { application } = await creerApi();

    const reponse = await application.inject({ method: "GET", url: "/v1/sante/pret" });

    expect(reponse.statusCode).toBe(200);
    verifierContrat("lireDisponibilite", reponse);
  });

  it("503 service-indisponible : une dépendance ne répond pas", async () => {
    const { application, sondes } = await creerApi();
    sondes.stockage = false;

    const reponse = await application.inject({ method: "GET", url: "/v1/sante/pret" });

    expect(reponse.statusCode).toBe(503);
    expect(problemeDe(reponse).type).toBe(TYPE("service-indisponible"));
    verifierContrat("lireDisponibilite", reponse);
  });
});

describe("catalogue des problèmes", () => {
  it("reprend l'onglet Erreurs du contrat, slug pour slug", async () => {
    const { readFileSync } = await import("node:fs");
    const csv = readFileSync(
      new URL("../../../packages/contract/table/erreurs.csv", import.meta.url),
      "utf8",
    );
    const lignes = csv
      .trim()
      .split("\n")
      .slice(1)
      .map((ligne) => ligne.split(","))
      .filter(([slug]) => slug !== "about:blank")
      .map(([slug, statut, titre]) => [slug, { statut: Number(statut), titre }]);

    expect(CATALOGUE_PROBLEMES).toEqual(Object.fromEntries(lignes));
  });
});

describe("erreur inattendue", () => {
  it("500 about:blank, sans la pile ni le message d'origine", async () => {
    const api = await creerApi();
    api.monde.casDUsage.lireMonCompte.executer = () => Promise.reject(new Error("secret interne"));
    api.monde.depots.comptes.trouverParId = () => Promise.reject(new Error("secret interne"));
    await api.monde.compte();
    const connexion = await api.application.inject({
      method: "POST",
      url: "/v1/sessions",
      payload: { email: "nayan@example.com", motDePasse: "une phrase de passe solide" },
    });
    const session = connexion.cookies.find((c) => c.name === "session")?.value ?? "";

    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session },
    });

    expect(reponse.statusCode).toBe(500);
    expect(reponse.json()).toMatchObject({
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
    });
    expect(reponse.body).not.toContain("secret");
    verifierContrat("lireMonCompte", reponse);
  });
});
