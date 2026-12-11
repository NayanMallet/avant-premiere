import { MOT_DE_PASSE_TEST } from "@avant-premiere/core/fakes";
import { beforeEach, describe, expect, it } from "vitest";

import { cookie, creerApi, ORIGINE_WEB, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";

let api: Api;
beforeEach(async () => {
  api = await creerApi();
});

const ARTISTE = {
  email: "nayan@example.com",
  prenom: "Nayan",
  role: "artiste",
  motDePasse: MOT_DE_PASSE_TEST,
};

async function inscrire(corps: object) {
  return api.application.inject({
    method: "POST",
    url: "/v1/comptes",
    headers: { origin: ORIGINE_WEB },
    payload: corps,
  });
}

async function connecter(): Promise<string> {
  const reponse = await api.application.inject({
    method: "POST",
    url: "/v1/sessions",
    payload: { email: ARTISTE.email, motDePasse: MOT_DE_PASSE_TEST },
  });
  return cookie(reponse, "session") ?? "";
}

describe("POST /v1/comptes (ligne 1)", () => {
  it("201 : crée un artiste, avec Location vers /comptes/moi", async () => {
    const reponse = await inscrire(ARTISTE);

    expect(reponse.statusCode).toBe(201);
    expect(reponse.headers.location).toBe("/v1/comptes/moi");
    expect(reponse.json()).toMatchObject({ email: "nayan@example.com", role: "artiste" });
    expect(reponse.body).not.toContain("motDePasse");
    verifierContrat("creerCompte", reponse);
  });

  it("202 : crée un auditeur et lui envoie un lien de connexion", async () => {
    const reponse = await inscrire({ email: "lea@example.com", prenom: "Léa", role: "auditeur" });

    expect(reponse.statusCode).toBe(202);
    expect(api.monde.messagerie.liensConnexion).toHaveLength(1);
    verifierContrat("creerCompte", reponse);
  });

  it("409 email-deja-utilise", async () => {
    await inscrire(ARTISTE);
    const reponse = await inscrire(ARTISTE);

    expect(reponse.statusCode).toBe(409);
    expect(problemeDe(reponse).type).toBe(TYPE("email-deja-utilise"));
    verifierContrat("creerCompte", reponse);
  });

  it("422 valeurs-invalides : un pointeur par champ fautif", async () => {
    const reponse = await inscrire({ email: "pas-une-adresse", role: "chef", motDePasse: "court" });

    expect(reponse.statusCode).toBe(422);
    const pointeurs = reponse
      .json<{ errors: { pointer: string }[] }>()
      .errors.map((e) => e.pointer)
      .sort();
    expect(pointeurs).toEqual(["#/email", "#/motDePasse", "#/prenom", "#/role"]);
    verifierContrat("creerCompte", reponse);
  });

  it("422 : un nom de champ envoyé ne revient jamais avec un caractère de contrôle (M7)", async () => {
    const reponse = await inscrire({ ...ARTISTE, role: "artiste", "a\u0001/b~": 1 });

    expect(reponse.statusCode).toBe(422);
    const [erreur] = reponse.json<{ errors: { pointer: string }[] }>().errors;
    expect(erreur?.pointer).toBe("#/a%01~1b~0");
    verifierContrat("creerCompte", reponse);
  });

  it("422 : un texte qui porte le caractère nul est refusé, pas un 500 de PostgreSQL (M7)", async () => {
    const reponse = await inscrire({ ...ARTISTE, role: "artiste", prenom: "Ma\u0000x" });

    expect(reponse.statusCode).toBe(422);
    expect(reponse.json()).toMatchObject({ errors: [{ pointer: "#/prenom" }] });
    verifierContrat("creerCompte", reponse);
  });

  it("422 : au plus 50 erreurs, comme le contrat (M7)", async () => {
    const champs = Object.fromEntries(
      Array.from({ length: 80 }, (_, index) => [`champ${String(index)}`, 1]),
    );
    const reponse = await inscrire({ ...ARTISTE, role: "artiste", ...champs });

    expect(reponse.statusCode).toBe(422);
    expect(reponse.json<{ errors: unknown[] }>().errors).toHaveLength(50);
    verifierContrat("creerCompte", reponse);
  });

  it("422 valeurs-invalides : un champ hors contrat est refusé, pas ignoré (API3)", async () => {
    const reponse = await inscrire({ ...ARTISTE, role: "artiste", estAdmin: true });

    expect(reponse.statusCode).toBe(422);
    expect(reponse.json()).toMatchObject({ errors: [{ pointer: "#/estAdmin" }] });
  });

  it("422 valeurs-invalides : la règle métier « pas de mot de passe pour un auditeur »", async () => {
    const reponse = await inscrire({
      email: "lea@example.com",
      prenom: "Léa",
      role: "auditeur",
      motDePasse: MOT_DE_PASSE_TEST,
    });

    expect(reponse.statusCode).toBe(422);
    expect(reponse.json()).toMatchObject({ errors: [{ pointer: "#/motDePasse" }] });
    verifierContrat("creerCompte", reponse);
  });

  it("400 requete-illisible : JSON mal formé", async () => {
    const reponse = await api.application.inject({
      method: "POST",
      url: "/v1/comptes",
      headers: { "content-type": "application/json" },
      payload: "{ pas du json",
    });

    expect(reponse.statusCode).toBe(400);
    expect(problemeDe(reponse).type).toBe(TYPE("requete-illisible"));
    verifierContrat("creerCompte", reponse);
  });

  it("415 format-non-supporte : corps qui n'est pas du JSON", async () => {
    const reponse = await api.application.inject({
      method: "POST",
      url: "/v1/comptes",
      headers: { "content-type": "text/plain" },
      payload: "email=nayan@example.com",
    });

    expect(reponse.statusCode).toBe(415);
    verifierContrat("creerCompte", reponse);
  });

  it("415 format-non-supporte : corps attendu mais absent", async () => {
    const reponse = await api.application.inject({ method: "POST", url: "/v1/comptes" });

    expect(reponse.statusCode).toBe(415);
  });

  it("406 format-non-acceptable : le client n'accepte pas de JSON", async () => {
    const reponse = await api.application.inject({
      method: "POST",
      url: "/v1/comptes",
      headers: { accept: "text/html" },
      payload: ARTISTE,
    });

    expect(reponse.statusCode).toBe(406);
    verifierContrat("creerCompte", reponse);
  });
});

describe("GET et PATCH /v1/comptes/moi (lignes 6 et 7)", () => {
  it("200 : lit le compte de la session", async () => {
    await inscrire(ARTISTE);
    const session = await connecter();

    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session },
    });

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      email: "nayan@example.com",
      langue: "fr",
      suppressionPrevueLe: null,
    });
    verifierContrat("lireMonCompte", reponse);
  });

  it("401 non-authentifie : sans session", async () => {
    const reponse = await api.application.inject({ method: "GET", url: "/v1/comptes/moi" });

    expect(reponse.statusCode).toBe(401);
    expect(reponse.headers["content-language"]).toBe("fr");
    verifierContrat("lireMonCompte", reponse);
  });

  it("401 non-authentifie : un jeton de session inconnu est aussi effacé du navigateur", async () => {
    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session: "faux" },
    });

    expect(reponse.statusCode).toBe(401);
    expect(String(reponse.headers["set-cookie"])).toMatch(/^session=;/u);
  });

  it("200 : modifie le prénom et la langue", async () => {
    await inscrire(ARTISTE);
    const session = await connecter();

    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/comptes/moi",
      cookies: { session },
      payload: { prenom: "Nay", langue: "en" },
    });

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({ prenom: "Nay", langue: "en" });
    verifierContrat("modifierMonCompte", reponse);
  });

  it("422 valeurs-invalides : une modification vide", async () => {
    await inscrire(ARTISTE);
    const session = await connecter();

    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/comptes/moi",
      cookies: { session },
      payload: {},
    });

    expect(reponse.statusCode).toBe(422);
    verifierContrat("modifierMonCompte", reponse);
  });

  it("401 non-authentifie : modifier sans session", async () => {
    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/comptes/moi",
      payload: { langue: "en" },
    });

    expect(reponse.statusCode).toBe(401);
    verifierContrat("modifierMonCompte", reponse);
  });
});
