import { octetsWav } from "@avant-premiere/core/fakes";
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
import type { Compte, Son, Version } from "@avant-premiere/core";

let api: Api;
let artiste: Compte;
let session: string;
let son: Son;
let principale: Version;

beforeEach(async () => {
  api = await creerApi();
  ({ compte: artiste, session } = await connecterArtiste(api));
  ({ son, principale } = await api.monde.son(artiste));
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
    cookies: { session: options.cookie ?? session },
    ...(options.payload === undefined ? {} : { payload: options.payload }),
  });
}

function deposer(versionId: string, octets: Uint8Array, type = "audio/wav") {
  return requete("PUT", `/v1/versions/${versionId}/audio`, { type, payload: Buffer.from(octets) });
}

describe("versions d'un son (lignes 36, 37, 39, 40)", () => {
  it("201 : crée une version en attente de son audio, avec Location", async () => {
    const reponse = await requete("POST", `/v1/sons/${son.id}/versions`, {
      payload: { libelle: "Mix 2 · voix devant" },
    });
    expect(reponse.statusCode).toBe(201);
    const { id } = reponse.json<{ id: string }>();
    expect(reponse.headers.location).toBe(`/v1/versions/${id}`);
    expect(reponse.json()).toMatchObject({ principale: false, statut: "attente_audio" });
    verifierContrat("creerVersion", reponse);
  });

  it("422 valeurs-invalides : libellé vide", async () => {
    const reponse = await requete("POST", `/v1/sons/${son.id}/versions`, {
      payload: { libelle: "" },
    });
    expect(reponse.statusCode).toBe(422);
    verifierContrat("creerVersion", reponse);
  });

  it("200 : liste ordonnée, la principale en tête ; 200 : lit et renomme une version", async () => {
    const mix2 = await api.monde.version(son, { libelle: "Mix 2", cleFormeOnde: "f.json" });

    const liste = await requete("GET", `/v1/sons/${son.id}/versions`);
    expect(liste.json()).toMatchObject({
      elements: [
        { id: principale.id, principale: true },
        { id: mix2.id, principale: false },
      ],
    });
    verifierContrat("listerVersions", liste);

    const lue = await requete("GET", `/v1/versions/${mix2.id}`);
    expect(lue.json()).toMatchObject({
      statut: "pret",
      formeOndeUrl: expect.stringContaining("f.json") as string,
      ecouteUrl: expect.stringContaining(mix2.id) as string,
    });
    verifierContrat("lireVersion", lue);

    const renommee = await requete("PATCH", `/v1/versions/${mix2.id}`, {
      payload: { libelle: "Master" },
    });
    expect(renommee.json()).toMatchObject({ libelle: "Master" });
    verifierContrat("modifierVersion", renommee);
  });

  it("404 : les versions d'un son d'un autre artiste", async () => {
    const chloe = await connecterArtiste(api, "chloe@example.com");
    for (const [operationId, url] of [
      ["listerVersions", `/v1/sons/${son.id}/versions`],
      ["lireVersion", `/v1/versions/${principale.id}`],
    ] as const) {
      const reponse = await requete("GET", url, { cookie: chloe.session });
      expect(reponse.statusCode).toBe(404);
      verifierContrat(operationId, reponse);
    }
  });
});

describe("PUT /v1/versions/{id}/audio (ligne 38)", () => {
  it("202 : fichier accepté, durée lue, conversion confiée au worker", async () => {
    const mix2 = await api.monde.casDUsage.creerVersion.executer(
      api.monde.connecte(artiste),
      son.id,
      "Mix 2",
    );
    api.monde.analyseur.dureeMsSuivante = 192_400;

    const reponse = await deposer(mix2.id, octetsWav());

    expect(reponse.statusCode).toBe(202);
    expect(reponse.headers.location).toBe(`/v1/versions/${mix2.id}`);
    expect(reponse.json()).toMatchObject({ statut: "en_traitement", dureeMs: 192_400 });
    expect(api.monde.taches.publiees).toHaveLength(1);
    verifierContrat("deposerAudio", reponse);
  });

  it("422 duree-incompatible (R5) : 3:15 contre 3:12", async () => {
    const mix2 = await api.monde.casDUsage.creerVersion.executer(
      api.monde.connecte(artiste),
      son.id,
      "Mix 2",
    );
    api.monde.analyseur.dureeMsSuivante = 195_000;

    const reponse = await deposer(mix2.id, octetsWav());

    expect(problemeDe(reponse)).toMatchObject({ status: 422, type: TYPE("duree-incompatible") });
    verifierContrat("deposerAudio", reponse);
  });

  it("409 audio-deja-ecoute (R7)", async () => {
    await api.monde.depots.versions.enregistrer({ ...principale, ecouteeLe: new Date() });
    const reponse = await deposer(principale.id, octetsWav());
    expect(problemeDe(reponse)).toMatchObject({ status: 409, type: TYPE("audio-deja-ecoute") });
    verifierContrat("deposerAudio", reponse);
  });

  it("415 format-audio-non-supporte : type annoncé hors contrat, ou signature fausse", async () => {
    const annonce = await deposer(principale.id, octetsWav(), "video/mp4");
    expect(problemeDe(annonce)).toMatchObject({
      status: 415,
      type: TYPE("format-audio-non-supporte"),
    });
    verifierContrat("deposerAudio", annonce);

    const deguise = await deposer(principale.id, new TextEncoder().encode("MZ exécutable déguisé"));
    expect(problemeDe(deguise).type).toBe(TYPE("format-audio-non-supporte"));
  });

  it("415 aussi sans Content-Type", async () => {
    const reponse = await api.application.inject({
      method: "PUT",
      url: `/v1/versions/${principale.id}/audio`,
      cookies: { session },
      payload: Buffer.from(octetsWav()),
    });
    expect(reponse.statusCode).toBe(415);
  });

  it("413 fichier-trop-lourd au-delà de 200 Mo", async () => {
    const reponse = await deposer(principale.id, new Uint8Array(200 * 1024 * 1024 + 1));
    expect(problemeDe(reponse)).toMatchObject({ status: 413, type: TYPE("fichier-trop-lourd") });
    verifierContrat("deposerAudio", reponse);
  }, 30_000);

  it("404 : la version d'un autre artiste", async () => {
    const chloe = await connecterArtiste(api, "chloe@example.com");
    const reponse = await requete("PUT", `/v1/versions/${principale.id}/audio`, {
      cookie: chloe.session,
      type: "audio/wav",
      payload: Buffer.from(octetsWav()),
    });
    expect(reponse.statusCode).toBe(404);
    verifierContrat("deposerAudio", reponse);
  });
});

describe("supprimer et ordonner les versions (lignes 41, 42)", () => {
  it("409 derniere-version, 409 version-principale, puis 204", async () => {
    const derniere = await requete("DELETE", `/v1/versions/${principale.id}`);
    expect(problemeDe(derniere)).toMatchObject({ status: 409, type: TYPE("derniere-version") });
    verifierContrat("supprimerVersion", derniere);

    const mix2 = await api.monde.version(son, { libelle: "Mix 2" });
    const principaleRefus = await requete("DELETE", `/v1/versions/${principale.id}`);
    expect(problemeDe(principaleRefus).type).toBe(TYPE("version-principale"));

    const supprimee = await requete("DELETE", `/v1/versions/${mix2.id}`);
    expect(supprimee.statusCode).toBe(204);
    verifierContrat("supprimerVersion", supprimee);
  });

  it("200 : nouvel ordre ; 422 : liste incomplète", async () => {
    const mix2 = await api.monde.version(son, { libelle: "Mix 2", position: 1 });
    const mix3 = await api.monde.version(son, { libelle: "Mix 3", position: 2 });

    const ordre = await requete("PUT", `/v1/sons/${son.id}/ordre-versions`, {
      payload: { versions: [mix3.id, principale.id, mix2.id] },
    });
    expect(ordre.statusCode).toBe(200);
    expect(
      ordre.json<{ elements: { libelle: string }[] }>().elements.map((v) => v.libelle),
    ).toEqual(["Mix 1", "Mix 3", "Mix 2"]);
    verifierContrat("ordonnerVersions", ordre);

    const incomplete = await requete("PUT", `/v1/sons/${son.id}/ordre-versions`, {
      payload: { versions: [mix3.id] },
    });
    expect(incomplete.statusCode).toBe(422);
    verifierContrat("ordonnerVersions", incomplete);
  });
});
