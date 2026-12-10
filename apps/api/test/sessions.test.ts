import { MOT_DE_PASSE_TEST } from "@avant-premiere/core/fakes";
import { beforeEach, describe, expect, it } from "vitest";

import { cookie, creerApi, enteteCookie, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";

let api: Api;
beforeEach(async () => {
  api = await creerApi();
  await api.monde.compte();
});

/** Le corps d'un problème sans son identifiant de requête, propre à chaque réponse. */
function sansInstance(corps: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(corps).filter(([cle]) => cle !== "instance"));
}

function connecter(motDePasse = MOT_DE_PASSE_TEST, email = "nayan@example.com") {
  return api.application.inject({
    method: "POST",
    url: "/v1/sessions",
    payload: { email, motDePasse },
  });
}

describe("POST /v1/sessions (ligne 2)", () => {
  it("201 : ouvre la session dans un cookie HttpOnly, Secure, SameSite=Lax", async () => {
    const reponse = await connecter();

    expect(reponse.statusCode).toBe(201);
    expect(reponse.json()).toMatchObject({ compte: { prenom: "Nayan", role: "artiste" } });
    const entete = enteteCookie(reponse, "session");
    expect(entete).toContain("HttpOnly");
    expect(entete).toContain("Secure");
    expect(entete).toContain("SameSite=Lax");
    expect(entete).toContain("Path=/");
    expect(reponse.body).not.toContain(cookie(reponse, "session") ?? "jeton absent");
    verifierContrat("ouvrirSession", reponse);
  });

  it("401 identifiants-invalides : même réponse pour un mauvais mot de passe et une adresse inconnue", async () => {
    const mauvais = await connecter("pas le bon mot de passe");
    const inconnue = await connecter(MOT_DE_PASSE_TEST, "inconnu@example.com");

    expect(mauvais.statusCode).toBe(401);
    expect(inconnue.statusCode).toBe(401);
    expect(sansInstance(mauvais.json())).toEqual(sansInstance(inconnue.json()));
    expect(problemeDe(mauvais).type).toBe(TYPE("identifiants-invalides"));
    verifierContrat("ouvrirSession", mauvais);
  });

  it("422 valeurs-invalides : e-mail mal formé", async () => {
    const reponse = await connecter(MOT_DE_PASSE_TEST, "nayan");

    expect(reponse.statusCode).toBe(422);
    verifierContrat("ouvrirSession", reponse);
  });

  it("change le jeton à chaque connexion (rotation)", async () => {
    const premiere = cookie(await connecter(), "session");
    const seconde = await api.application.inject({
      method: "POST",
      url: "/v1/sessions",
      cookies: { session: premiere ?? "" },
      payload: { email: "nayan@example.com", motDePasse: MOT_DE_PASSE_TEST },
    });

    expect(cookie(seconde, "session")).not.toBe(premiere);
    expect(api.monde.depots.sessions.lignes.size).toBe(1);
  });
});

describe("liens de connexion (lignes 3 et 4)", () => {
  it("202 : toujours, que l'adresse existe ou non", async () => {
    const connue = await api.application.inject({
      method: "POST",
      url: "/v1/sessions/liens",
      payload: { email: "nayan@example.com" },
    });
    const inconnue = await api.application.inject({
      method: "POST",
      url: "/v1/sessions/liens",
      payload: { email: "x@example.com" },
    });

    expect(connue.statusCode).toBe(202);
    expect(inconnue.statusCode).toBe(202);
    expect(connue.body).toBe(inconnue.body);
    expect(api.monde.messagerie.liensConnexion).toHaveLength(1);
    verifierContrat("demanderLienConnexion", connue);
  });

  it("422 valeurs-invalides : adresse mal formée", async () => {
    const reponse = await api.application.inject({
      method: "POST",
      url: "/v1/sessions/liens",
      payload: { email: "x" },
    });

    expect(reponse.statusCode).toBe(422);
    verifierContrat("demanderLienConnexion", reponse);
  });

  it("201 puis 410 lien-expire : R18, un lien ne sert qu'une fois", async () => {
    await api.application.inject({
      method: "POST",
      url: "/v1/sessions/liens",
      payload: { email: "nayan@example.com" },
    });
    const jeton = api.monde.messagerie.dernierJeton();

    const premiere = await api.application.inject({
      method: "POST",
      url: `/v1/sessions/liens/${jeton}`,
    });
    const seconde = await api.application.inject({
      method: "POST",
      url: `/v1/sessions/liens/${jeton}`,
    });

    expect(premiere.statusCode).toBe(201);
    expect(cookie(premiere, "session")).toBeDefined();
    verifierContrat("utiliserLienConnexion", premiere);
    expect(seconde.statusCode).toBe(410);
    expect(problemeDe(seconde).type).toBe(TYPE("lien-expire"));
    verifierContrat("utiliserLienConnexion", seconde);
  });

  it("404 ressource-introuvable : jeton inconnu ou mal formé", async () => {
    const inconnu = await api.application.inject({
      method: "POST",
      url: `/v1/sessions/liens/${"a".repeat(43)}`,
    });
    const malForme = await api.application.inject({
      method: "POST",
      url: "/v1/sessions/liens/court",
    });

    expect(inconnu.statusCode).toBe(404);
    expect(malForme.statusCode).toBe(404);
    verifierContrat("utiliserLienConnexion", inconnu);
    verifierContrat("utiliserLienConnexion", malForme);
  });
});

describe("DELETE /v1/sessions/courante (ligne 5)", () => {
  it("204 : ferme la session et efface le cookie", async () => {
    const session = cookie(await connecter(), "session") ?? "";

    const reponse = await api.application.inject({
      method: "DELETE",
      url: "/v1/sessions/courante",
      cookies: { session },
    });

    expect(reponse.statusCode).toBe(204);
    expect(enteteCookie(reponse, "session")).toMatch(/^session=;/u);
    verifierContrat("fermerSession", reponse);
    const apres = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session },
    });
    expect(apres.statusCode).toBe(401);
  });

  it("401 non-authentifie : sans session", async () => {
    const reponse = await api.application.inject({
      method: "DELETE",
      url: "/v1/sessions/courante",
    });

    expect(reponse.statusCode).toBe(401);
    verifierContrat("fermerSession", reponse);
  });
});

describe("expiration glissante", () => {
  it("repose le cookie quand la session est prolongée", async () => {
    const session = cookie(await connecter(), "session") ?? "";
    api.monde.horloge.avancer(2 * 24 * 60 * 60 * 1000);

    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session },
    });

    expect(reponse.statusCode).toBe(200);
    expect(cookie(reponse, "session")).toBe(session);
  });
});
