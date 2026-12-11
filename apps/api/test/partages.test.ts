import { beforeEach, describe, expect, it } from "vitest";

import { connecterArtiste, cookie, creerApi, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";
import type { Compte, Son, Version } from "@avant-premiere/core";

let api: Api;
let session: string;
let artiste: Compte;
let son: Son;
let principale: Version;

beforeEach(async () => {
  api = await creerApi();
  ({ compte: artiste, session } = await connecterArtiste(api));
  ({ son, principale } = await api.monde.son(artiste));
});

function requete(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  url: string,
  payload?: object,
  cookies: Record<string, string> = { session },
) {
  return api.application.inject({
    method,
    url,
    cookies,
    ...(payload === undefined ? {} : { payload }),
  });
}

async function partager(corps: object = {}): Promise<string> {
  const reponse = await requete("POST", "/v1/partages", {
    cible: { type: "son", id: son.id },
    ...corps,
  });
  return reponse.json<{ jeton: string }>().jeton;
}

describe("POST /v1/partages (ligne 55)", () => {
  it("201 : crée le lien, avec Location et l'URL à envoyer", async () => {
    const reponse = await requete("POST", "/v1/partages", {
      cible: { type: "son", id: son.id },
      ecoutesMax: 20,
    });

    expect(reponse.statusCode).toBe(201);
    const corps = reponse.json<{ jeton: string; url: string }>();
    expect(reponse.headers.location).toBe(`/v1/partages/${corps.jeton}`);
    expect(corps.url).toBe(`https://web.test/p/${corps.jeton}`);
    expect(reponse.json()).toMatchObject({ ecoutesMax: 20, statut: "actif", aveugle: true });
    verifierContrat("creerPartage", reponse);
  });

  it("401 sans session, 409 son-pas-pret, 422 sur une expiration passée", async () => {
    const anonyme = await requete(
      "POST",
      "/v1/partages",
      { cible: { type: "son", id: son.id } },
      {},
    );
    expect(anonyme.statusCode).toBe(401);
    verifierContrat("creerPartage", anonyme);

    const { son: brouillon } = await api.monde.son(artiste, {}, { statut: "en_traitement" });
    const pasPret = await requete("POST", "/v1/partages", {
      cible: { type: "son", id: brouillon.id },
    });
    expect(problemeDe(pasPret).type).toBe(TYPE("son-pas-pret"));
    verifierContrat("creerPartage", pasPret);

    const passe = await requete("POST", "/v1/partages", {
      cible: { type: "son", id: son.id },
      expireLe: "2020-01-01T00:00:00Z",
    });
    expect(passe.statusCode).toBe(422);
    verifierContrat("creerPartage", passe);
  });
});

describe("GET /v1/partages (ligne 56)", () => {
  it("200 : mes partages, paginés et filtrés", async () => {
    const jeton = await partager();
    await partager();
    await requete("POST", `/v1/partages/${jeton}/revocation`, {});

    const tous = await requete("GET", "/v1/partages");
    expect(tous.json()).toMatchObject({ pagination: { page: 1, limit: 20, total: 2 } });
    verifierContrat("listerPartages", tous);

    const inactifs = await requete("GET", `/v1/partages?actif=false&cible_id=${son.id}`);
    expect(inactifs.json()).toMatchObject({ elements: [{ jeton, statut: "revoque" }] });
  });
});

describe("GET /v1/partages/{jeton} (ligne 57)", () => {
  it("200 sans authentification : le son, ses versions et le lien pour écouter", async () => {
    const jeton = await partager();

    const reponse = await requete("GET", `/v1/partages/${jeton}`, undefined, {});

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      artiste: { nomScene: "Nayan" },
      cible: { type: "son", id: son.id, titre: son.titre, dureeMs: 192_000, commentaires: 0 },
      liens: { ecouter: { href: "/v1/ecoutes", methode: "POST" } },
      sondage: null,
      suivi: null,
    });
    expect(reponse.headers["cache-control"]).toBeUndefined();
    verifierContrat("ouvrirPartage", reponse);
  });

  it("404 partage-inconnu, 410 partage-revoque avec le seul nom de l'artiste", async () => {
    const inconnu = await requete("GET", "/v1/partages/AAAAAAAAAAAAAAAAAAAAAA", undefined, {});
    expect(problemeDe(inconnu).type).toBe(TYPE("partage-inconnu"));
    verifierContrat("ouvrirPartage", inconnu);

    const jeton = await partager();
    await requete("POST", `/v1/partages/${jeton}/revocation`, { motif: "transféré" });
    const revoque = await requete("GET", `/v1/partages/${jeton}`, undefined, {});
    expect(revoque.statusCode).toBe(410);
    expect(revoque.json()).toMatchObject({ artiste: { nomScene: "Nayan" } });
    expect(revoque.body).not.toContain(son.titre);
    verifierContrat("ouvrirPartage", revoque);
  });
});

describe("POST /v1/partages/{jeton}/revocation (ligne 58)", () => {
  it("201 puis 409 partage-deja-revoque ; 404 pour un autre artiste", async () => {
    const jeton = await partager();
    const autre = await connecterArtiste(api, "autre@example.com");
    const etranger = await requete(
      "POST",
      `/v1/partages/${jeton}/revocation`,
      {},
      {
        session: autre.session,
      },
    );
    expect(problemeDe(etranger).type).toBe(TYPE("partage-inconnu"));

    const premiere = await requete("POST", `/v1/partages/${jeton}/revocation`, { motif: "erreur" });
    expect(premiere.statusCode).toBe(201);
    expect(premiere.json()).toMatchObject({ jeton, motif: "erreur" });
    verifierContrat("revoquerPartage", premiere);

    const seconde = await requete("POST", `/v1/partages/${jeton}/revocation`, {});
    expect(problemeDe(seconde).type).toBe(TYPE("partage-deja-revoque"));
    verifierContrat("revoquerPartage", seconde);
  });
});

describe("DELETE /v1/partages/{jeton} (ligne 87)", () => {
  it("409 tant que le lien est valide, puis 204 ; il sort de la liste et répond toujours 410", async () => {
    const jeton = await partager();
    const anonyme = await requete("DELETE", `/v1/partages/${jeton}`, undefined, {});
    expect(problemeDe(anonyme).type).toBe(TYPE("non-authentifie"));
    verifierContrat("supprimerPartage", anonyme);

    const valide = await requete("DELETE", `/v1/partages/${jeton}`);
    expect(problemeDe(valide).type).toBe(TYPE("partage-encore-valide"));
    verifierContrat("supprimerPartage", valide);

    await requete("POST", `/v1/partages/${jeton}/revocation`, {});
    const supprime = await requete("DELETE", `/v1/partages/${jeton}`);
    expect(supprime.statusCode).toBe(204);
    verifierContrat("supprimerPartage", supprime);

    const liste = await requete("GET", "/v1/partages");
    expect(liste.json()).toMatchObject({ elements: [], pagination: { total: 0 } });
    const ouvert = await requete("GET", `/v1/partages/${jeton}`, undefined, {});
    expect(problemeDe(ouvert).type).toBe(TYPE("partage-revoque"));

    const encore = await requete("DELETE", `/v1/partages/${jeton}`);
    expect(problemeDe(encore).type).toBe(TYPE("partage-inconnu"));
    verifierContrat("supprimerPartage", encore);
  });
});

describe("demandes de nouveau lien (lignes 59 et 60)", () => {
  it("202 pour un lien révoqué, 409 pour un lien valide ; l'artiste les liste", async () => {
    const jeton = await partager();
    const corps = { prenom: "Hugo", email: "hugo@example.com" };

    const valide = await requete("POST", `/v1/partages/${jeton}/demandes`, corps, {});
    expect(problemeDe(valide).type).toBe(TYPE("partage-encore-valide"));
    verifierContrat("demanderNouveauLien", valide);

    await requete("POST", `/v1/partages/${jeton}/revocation`, {});
    const acceptee = await requete("POST", `/v1/partages/${jeton}/demandes`, corps, {});
    expect(acceptee.statusCode).toBe(202);
    verifierContrat("demanderNouveauLien", acceptee);

    const liste = await requete("GET", `/v1/partages/${jeton}/demandes`);
    expect(liste.json()).toMatchObject({ elements: [corps], pagination: { total: 1 } });
    verifierContrat("listerDemandesLien", liste);
  });
});

describe("écoutes (lignes 61 à 64)", () => {
  async function devenirInvite(jeton: string): Promise<string> {
    const reponse = await requete("POST", "/v1/invites", { jetonPartage: jeton }, {});
    return cookie(reponse, "invite") ?? "";
  }

  it("ouvre une écoute en invité, la relit, change de version et envoie un segment", async () => {
    const mix2 = await api.monde.version(son, { libelle: "Mix 2", position: 1 });
    const jeton = await partager();
    const invite = await devenirInvite(jeton);

    const ouverte = await requete(
      "POST",
      "/v1/ecoutes",
      { sonId: son.id, jetonPartage: jeton },
      {
        invite,
      },
    );
    expect(ouverte.statusCode).toBe(201);
    const { id } = ouverte.json<{ id: string }>();
    expect(ouverte.headers.location).toBe(`/v1/ecoutes/${id}`);
    expect(ouverte.json()).toMatchObject({ versionId: principale.id, segmentSuivant: 1 });
    verifierContrat("ouvrirEcoute", ouverte);

    const relue = await requete("GET", `/v1/ecoutes/${id}`, undefined, { invite });
    expect(relue.statusCode).toBe(200);
    verifierContrat("lireEcoute", relue);

    const changee = await requete(
      "PATCH",
      `/v1/ecoutes/${id}`,
      { versionId: mix2.id, positionMs: 72_000 },
      { invite },
    );
    expect(changee.json()).toMatchObject({ versionId: mix2.id, positionMs: 72_000 });
    verifierContrat("changerVersionEcoute", changee);

    const segment = {
      versionId: mix2.id,
      passages: [{ debutMs: 62_000, finMs: 72_000 }],
      positionMs: 72_000,
    };
    const premier = await requete("PUT", `/v1/ecoutes/${id}/segments/1`, segment, { invite });
    expect(premier.statusCode).toBe(201);
    verifierContrat("enregistrerSegment", premier);
    const renvoi = await requete("PUT", `/v1/ecoutes/${id}/segments/1`, segment, { invite });
    expect(renvoi.statusCode).toBe(204);
    verifierContrat("enregistrerSegment", renvoi);
    const different = await requete(
      "PUT",
      `/v1/ecoutes/${id}/segments/1`,
      { ...segment, positionMs: 70_000 },
      { invite },
    );
    expect(problemeDe(different).type).toBe(TYPE("segment-different"));
    verifierContrat("enregistrerSegment", different);

    const retour = await requete("GET", `/v1/partages/${jeton}`, undefined, { invite });
    expect(retour.json()).toMatchObject({
      suivi: {
        sons: [{ sonId: son.id, reprise: { versionId: mix2.id, positionMs: 72_000 } }],
        dernierSonId: son.id,
        vote: null,
      },
    });
    expect(retour.headers["cache-control"]).toBe("private, no-store");
    verifierContrat("ouvrirPartage", retour);
  });

  it("401 sans identité, 410 au-delà des écoutes permises, 404 pour l'écoute d'un autre", async () => {
    const jeton = await partager({ ecoutesMax: 1 });
    const corps = { sonId: son.id, jetonPartage: jeton };

    const anonyme = await requete("POST", "/v1/ecoutes", corps, {});
    expect(anonyme.statusCode).toBe(401);
    verifierContrat("ouvrirEcoute", anonyme);

    const invite = await devenirInvite(jeton);
    const ouverte = await requete("POST", "/v1/ecoutes", corps, { invite });
    const epuise = await requete("POST", "/v1/ecoutes", corps, { invite });
    expect(problemeDe(epuise).type).toBe(TYPE("ecoutes-max-atteint"));
    verifierContrat("ouvrirEcoute", epuise);

    const autre = await requete(
      "GET",
      `/v1/ecoutes/${ouverte.json<{ id: string }>().id}`,
      undefined,
      {
        session,
      },
    );
    expect(autre.statusCode).toBe(404);
    verifierContrat("lireEcoute", autre);
  });

  it("422 position-hors-duree sur un segment qui déborde du son", async () => {
    const jeton = await partager();
    const invite = await devenirInvite(jeton);
    const ouverte = await requete(
      "POST",
      "/v1/ecoutes",
      { sonId: son.id, jetonPartage: jeton },
      {
        invite,
      },
    );
    const reponse = await requete(
      "PUT",
      `/v1/ecoutes/${ouverte.json<{ id: string }>().id}/segments/1`,
      { versionId: principale.id, passages: [{ debutMs: 0, finMs: 999_999 }], positionMs: 0 },
      { invite },
    );
    expect(problemeDe(reponse).type).toBe(TYPE("position-hors-duree"));
    verifierContrat("enregistrerSegment", reponse);
  });
});

describe("un projet partagé (lignes 55, 57 et 61, cible projet)", () => {
  async function projetPartage(): Promise<{ jeton: string; ecarte: Son }> {
    const { son: ecarte } = await api.monde.son(artiste, { titre: "Brume" });
    const cree = await requete("POST", "/v1/projets", { titre: "Avant l'aube", type: "ep" });
    const { id } = cree.json<{ id: string }>();
    await requete("PUT", `/v1/projets/${id}/sons`, {
      sons: [
        { sonId: son.id, decision: "retenu" },
        { sonId: ecarte.id, decision: "ecarte" },
      ],
    });
    const partage = await requete("POST", "/v1/partages", { cible: { type: "projet", id } });
    expect(partage.statusCode).toBe(201);
    expect(partage.json()).toMatchObject({ cible: { type: "projet", id } });
    verifierContrat("creerPartage", partage);
    return { jeton: partage.json<{ jeton: string }>().jeton, ecarte };
  }

  it("200 : le projet, ses sons non écartés et le gabarit des commentaires", async () => {
    const { jeton } = await projetPartage();

    const reponse = await requete("GET", `/v1/partages/${jeton}`, undefined, {});

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      cible: {
        type: "projet",
        titre: "Avant l'aube",
        typeProjet: "ep",
        sons: [{ id: son.id, titre: son.titre, dureeMs: 192_000 }],
      },
      liens: { commentaires: { href: "/v1/sons/{sonId}/commentaires" } },
    });
    verifierContrat("ouvrirPartage", reponse);
  });

  it("201 pour écouter un son du projet, 404 pour un son écarté ; 404 pour le projet d'un autre", async () => {
    const { jeton, ecarte } = await projetPartage();
    const reponse = await requete("POST", "/v1/invites", { jetonPartage: jeton }, {});
    const invite = cookie(reponse, "invite") ?? "";

    const ouverte = await requete(
      "POST",
      "/v1/ecoutes",
      { sonId: son.id, jetonPartage: jeton },
      {
        invite,
      },
    );
    expect(ouverte.statusCode).toBe(201);
    const refusee = await requete(
      "POST",
      "/v1/ecoutes",
      { sonId: ecarte.id, jetonPartage: jeton },
      { invite },
    );
    expect(refusee.statusCode).toBe(404);

    const autre = await connecterArtiste(api, "autre@example.com");
    const projet = await requete(
      "POST",
      "/v1/projets",
      { titre: "EP", type: "ep" },
      { session: autre.session },
    );
    const { id } = projet.json<{ id: string }>();
    const etranger = await requete("POST", "/v1/partages", { cible: { type: "projet", id } });
    expect(etranger.statusCode).toBe(404);
  });
});

describe("GET /v1/versions/{id} pour un proche (ligne 39, écart M5k)", () => {
  it("200 avec la forme d'onde d'une version prête ; 404 hors du lien", async () => {
    const { principale: avecOnde } = await api.monde.son(
      artiste,
      { titre: "Brume" },
      { cleFormeOnde: "formes/brume.json" },
    );
    const partage = await requete("POST", "/v1/partages", {
      cible: { type: "son", id: avecOnde.sonId },
    });
    const { jeton } = partage.json<{ jeton: string }>();
    const reponse = await requete("POST", "/v1/invites", { jetonPartage: jeton }, {});
    const invite = cookie(reponse, "invite") ?? "";

    const lue = await requete("GET", `/v1/versions/${avecOnde.id}`, undefined, { invite });
    expect(lue.statusCode).toBe(200);
    expect(lue.json<{ formeOndeUrl: string }>().formeOndeUrl).toContain("formes/brume.json");
    expect(lue.json<{ ecouteUrl: string | null }>().ecouteUrl).toBeNull();
    verifierContrat("lireVersion", lue);

    const horsLien = await requete("GET", `/v1/versions/${principale.id}`, undefined, { invite });
    expect(horsLien.statusCode).toBe(404);
  });
});
