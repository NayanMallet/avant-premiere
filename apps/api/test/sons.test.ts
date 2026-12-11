import { octetsPng } from "@avant-premiere/core/fakes";
import { beforeEach, describe, expect, it } from "vitest";

import {
  connecterArtiste,
  creerApi,
  ORIGINE_WEB,
  problemeDe,
  TYPE,
  verifierContrat,
} from "./outils.js";

import type { Api } from "./outils.js";
import type { Compte } from "@avant-premiere/core";

let api: Api;
let artiste: Compte;
let session: string;

beforeEach(async () => {
  api = await creerApi();
  ({ compte: artiste, session } = await connecterArtiste(api));
});

function requete(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  url: string,
  options: { payload?: object | Buffer; cookie?: string; type?: string } = {},
) {
  return api.application.inject({
    method,
    url,
    headers: {
      origin: ORIGINE_WEB,
      ...(options.type === undefined ? {} : { "content-type": options.type }),
    },
    cookies:
      options.cookie === undefined
        ? { session }
        : options.cookie === ""
          ? {}
          : { session: options.cookie },
    ...(options.payload === undefined ? {} : { payload: options.payload }),
  });
}

describe("POST /v1/sons (ligne 29)", () => {
  it("201 : crée le son et sa version principale en attente, avec Location", async () => {
    const reponse = await requete("POST", "/v1/sons", {
      payload: { titre: "Minuit sur la Garonne", visibilite: "privee", tags: ["toulouse"] },
    });

    expect(reponse.statusCode).toBe(201);
    const corps = reponse.json<{ id: string; versionPrincipale: { id: string } }>();
    expect(reponse.headers.location).toBe(`/v1/sons/${corps.id}`);
    expect(corps).toMatchObject({
      statut: "attente_audio",
      versionPrincipale: { statut: "attente_audio" },
    });
    expect(reponse.json()).toMatchObject({
      liens: {
        audio: { href: `/v1/versions/${corps.versionPrincipale.id}/audio`, methode: "PUT" },
      },
    });
    verifierContrat("creerSon", reponse);
  });

  it("401 non-authentifie", async () => {
    const reponse = await requete("POST", "/v1/sons", {
      cookie: "",
      payload: { titre: "Brume", visibilite: "privee" },
    });
    expect(problemeDe(reponse).type).toBe(TYPE("non-authentifie"));
    verifierContrat("creerSon", reponse);
  });

  it("403 acces-refuse pour un auditeur", async () => {
    await api.monde.compte({
      email: "lea@example.com" as never,
      role: "auditeur",
      motDePasseHache: null,
    });
    const auditeur = api.monde.depots.comptes;
    const lea = [...auditeur.lignes.values()].find((compte) => compte.role === "auditeur");
    const jeton = "jeton-session-lea";
    await api.monde.depots.sessions.ajouter({
      id: "se_00000000000000000000000077",
      compteId: lea?.id ?? "u_0",
      empreinteJeton: api.monde.jetons.empreinte(jeton),
      creeLe: api.monde.horloge.maintenant(),
      expireLe: new Date(api.monde.horloge.maintenant().getTime() + 3_600_000),
    });
    const reponse = await requete("POST", "/v1/sons", {
      cookie: jeton,
      payload: { titre: "Brume", visibilite: "privee" },
    });
    expect(reponse.statusCode).toBe(403);
    expect(problemeDe(reponse).type).toBe(TYPE("acces-refuse"));
    verifierContrat("creerSon", reponse);
  });

  it("422 valeurs-invalides : son programmé sans date, champ inconnu", async () => {
    const sansDate = await requete("POST", "/v1/sons", {
      payload: { titre: "Brume", visibilite: "programmee" },
    });
    expect(sansDate.statusCode).toBe(422);
    expect(sansDate.json()).toMatchObject({ errors: [{ pointer: "#/publieLe" }] });
    verifierContrat("creerSon", sansDate);

    const inconnu = await requete("POST", "/v1/sons", {
      payload: { titre: "Brume", visibilite: "privee", artisteId: artiste.id },
    });
    expect(inconnu.statusCode).toBe(422);
    expect(inconnu.json()).toMatchObject({ errors: [{ pointer: "#/artisteId" }] });
  });
});

describe("GET /v1/sons (ligne 30)", () => {
  it("200 : mes sons, paginés, avec le total", async () => {
    await api.monde.son(artiste, { titre: "Brume" });
    await api.monde.son(artiste, { titre: "Pont neuf" });

    const reponse = await requete("GET", "/v1/sons?tri=titre&limit=1&page=2");

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      elements: [
        {
          titre: "Pont neuf",
          statut: "pret",
          dureeMs: 192_000,
          versions: 1,
          creeLe: expect.any(String) as unknown,
          apercu: { ecoutes: 0, commentaires: 0, pic: null, projet: null },
        },
      ],
      pagination: { page: 2, limit: 1, total: 2 },
    });
    verifierContrat("listerSons", reponse);
  });

  it("200 : pagination par défaut (page 1, 20 éléments)", async () => {
    const reponse = await requete("GET", "/v1/sons?q=brume&statut=pret&visibilite=privee");
    expect(reponse.json()).toMatchObject({ pagination: { page: 1, limit: 20, total: 0 } });
  });

  it("422 filtre-invalide : limite trop grande, tri ou paramètre inconnu", async () => {
    for (const url of ["/v1/sons?limit=51", "/v1/sons?tri=duree", "/v1/sons?inconnu=1"]) {
      const reponse = await requete("GET", url);
      expect(reponse.statusCode, url).toBe(422);
      expect(problemeDe(reponse).type).toBe(TYPE("filtre-invalide"));
      verifierContrat("listerSons", reponse);
    }
  });

  it("401 non-authentifie", async () => {
    const reponse = await requete("GET", "/v1/sons", { cookie: "" });
    expect(reponse.statusCode).toBe(401);
    verifierContrat("listerSons", reponse);
  });
});

describe("GET, PATCH, DELETE /v1/sons/{id} (lignes 31 à 33)", () => {
  it("200 : le son, son artiste et ses versions, principale en tête", async () => {
    const { son } = await api.monde.son(artiste);
    await api.monde.version(son, { libelle: "Mix 2", position: 1 });

    const reponse = await requete("GET", `/v1/sons/${son.id}`);

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      artiste: { slug: "nayan", nomScene: "Nayan" },
      statut: "pret",
      versions: [{ id: son.versionPrincipaleId }, { libelle: "Mix 2" }],
      pochetteUrl: null,
    });
    verifierContrat("lireSon", reponse);
  });

  it("404 : le son d'un autre artiste n'existe pas pour moi (R11), ni pour un anonyme", async () => {
    const { son } = await api.monde.son(artiste);
    const chloe = await connecterArtiste(api, "chloe@example.com");

    for (const cookie of [chloe.session, ""]) {
      const reponse = await requete("GET", `/v1/sons/${son.id}`, { cookie });
      expect(reponse.statusCode).toBe(404);
      expect(problemeDe(reponse).type).toBe(TYPE("ressource-introuvable"));
      verifierContrat("lireSon", reponse);
    }
  });

  it("404 pour un identifiant mal formé", async () => {
    const reponse = await requete("GET", "/v1/sons/so_pas-un-typeid");
    expect(reponse.statusCode).toBe(404);
  });

  it("200 : modifie les infos ; 409 son-pas-pret ; 409 adresse-deja-prise", async () => {
    const pret = await api.monde.son(artiste);
    const enCours = await api.monde.son(artiste, {}, { statut: "en_traitement" });

    const modifie = await requete("PATCH", `/v1/sons/${pret.son.id}`, {
      payload: { visibilite: "publique", slug: "minuit", genre: "rap" },
    });
    expect(modifie.statusCode).toBe(200);
    expect(modifie.json()).toMatchObject({ visibilite: "publique", slug: "minuit", genre: "rap" });
    verifierContrat("modifierSon", modifie);

    const pasPret = await requete("PATCH", `/v1/sons/${enCours.son.id}`, {
      payload: { visibilite: "publique" },
    });
    expect(problemeDe(pasPret)).toMatchObject({ status: 409, type: TYPE("son-pas-pret") });
    verifierContrat("modifierSon", pasPret);

    const second = await api.monde.son(artiste, { visibilite: "publique" });
    const prise = await requete("PATCH", `/v1/sons/${second.son.id}`, {
      payload: { slug: "minuit" },
    });
    expect(problemeDe(prise)).toMatchObject({ status: 409, type: TYPE("adresse-deja-prise") });
    verifierContrat("modifierSon", prise);
  });

  it("422 valeurs-invalides : corps vide, adresse mal formée", async () => {
    const { son } = await api.monde.son(artiste);
    const vide = await requete("PATCH", `/v1/sons/${son.id}`, { payload: {} });
    expect(vide.statusCode).toBe(422);
    verifierContrat("modifierSon", vide);
    const slug = await requete("PATCH", `/v1/sons/${son.id}`, { payload: { slug: "Pas Bon" } });
    expect(slug.statusCode).toBe(422);
  });

  it("204 : supprime ; puis 404", async () => {
    const { son } = await api.monde.son(artiste);
    const reponse = await requete("DELETE", `/v1/sons/${son.id}`);
    expect(reponse.statusCode).toBe(204);
    verifierContrat("supprimerSon", reponse);
    const encore = await requete("DELETE", `/v1/sons/${son.id}`);
    expect(encore.statusCode).toBe(404);
    verifierContrat("supprimerSon", encore);
  });
});

describe("PUT /v1/sons/{id}/pochette (ligne 34)", () => {
  it("200 : une image PNG, renvoyée en URL signée", async () => {
    const { son } = await api.monde.son(artiste);
    const reponse = await requete("PUT", `/v1/sons/${son.id}/pochette`, {
      type: "image/png",
      payload: Buffer.from(octetsPng()),
    });
    expect(reponse.statusCode).toBe(200);
    expect(reponse.json<{ pochetteUrl: string }>().pochetteUrl).toContain("pochette");
    verifierContrat("remplacerPochetteSon", reponse);

    const liste = await requete("GET", "/v1/sons");
    verifierContrat("listerSons", liste);
    const ligne = liste
      .json<{ elements: { id: string; pochetteUrl: string | null }[] }>()
      .elements.find((element) => element.id === son.id);
    expect(ligne?.pochetteUrl).toContain(`sons/${son.id}/pochette`);
  });

  it("415 format-image-non-supporte : type annoncé hors contrat, ou faux PNG", async () => {
    const { son } = await api.monde.son(artiste);
    const gif = await requete("PUT", `/v1/sons/${son.id}/pochette`, {
      type: "image/gif",
      payload: Buffer.from("GIF89a"),
    });
    expect(problemeDe(gif)).toMatchObject({ status: 415, type: TYPE("format-image-non-supporte") });
    verifierContrat("remplacerPochetteSon", gif);

    const faux = await requete("PUT", `/v1/sons/${son.id}/pochette`, {
      type: "image/png",
      payload: Buffer.from("<svg onload=alert(1)>"),
    });
    expect(problemeDe(faux).type).toBe(TYPE("format-image-non-supporte"));
  });

  it("413 fichier-trop-lourd au-delà de 5 Mo", async () => {
    const { son } = await api.monde.son(artiste);
    const reponse = await requete("PUT", `/v1/sons/${son.id}/pochette`, {
      type: "image/jpeg",
      payload: Buffer.alloc(5 * 1024 * 1024 + 1),
    });
    expect(problemeDe(reponse)).toMatchObject({ status: 413, type: TYPE("fichier-trop-lourd") });
    verifierContrat("remplacerPochetteSon", reponse);
  });

  it("404 pour le son d'un autre artiste", async () => {
    const { son } = await api.monde.son(artiste);
    const chloe = await connecterArtiste(api, "chloe@example.com");
    const reponse = await requete("PUT", `/v1/sons/${son.id}/pochette`, {
      cookie: chloe.session,
      type: "image/png",
      payload: Buffer.from(octetsPng()),
    });
    expect(reponse.statusCode).toBe(404);
    verifierContrat("remplacerPochetteSon", reponse);
  });
});
