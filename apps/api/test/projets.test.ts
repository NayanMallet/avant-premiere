import { beforeEach, describe, expect, it } from "vitest";

import { octetsPng } from "../../../packages/core/test/fakes/index.js";

import {
  connecterArtiste,
  creerApi,
  ORIGINE_WEB,
  problemeDe,
  TYPE,
  verifierContrat,
} from "./outils.js";

import type { IdOperation } from "../src/contrat/types.js";
import type { Api } from "./outils.js";
import type { Compte, Son, Version } from "@avant-premiere/core";

let api: Api;
let session: string;
let artiste: Compte;
let minuit: Son;
let mix1: Version;
let brume: Son;

type Methode = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

function requete(
  method: Methode,
  url: string,
  options: {
    payload?: object | Buffer;
    type?: string;
    session?: string;
    entetes?: Record<string, string>;
  } = {},
) {
  return api.application.inject({
    method,
    url,
    headers: {
      origin: ORIGINE_WEB,
      ...(options.type === undefined ? {} : { "content-type": options.type }),
      ...options.entetes,
    },
    cookies: options.session === "" ? {} : { session: options.session ?? session },
    ...(options.payload === undefined ? {} : { payload: options.payload }),
  });
}

function attendu(
  operationId: IdOperation,
  statut: number,
  reponse: Awaited<ReturnType<typeof requete>>,
) {
  expect(reponse.statusCode, reponse.body).toBe(statut);
  verifierContrat(operationId, reponse);
  return reponse;
}

async function creerProjet(corps: object = {}): Promise<string> {
  const reponse = await requete("POST", "/v1/projets", {
    payload: { titre: "Avant l'aube", type: "ep", placesVisees: 4, ...corps },
  });
  return reponse.json<{ id: string }>().id;
}

function remplacer(projetId: string, sons: object[]) {
  return requete("PUT", `/v1/projets/${projetId}/sons`, { payload: { sons } });
}

beforeEach(async () => {
  api = await creerApi();
  ({ compte: artiste, session } = await connecterArtiste(api));
  ({ son: minuit, principale: mix1 } = await api.monde.son(artiste));
  ({ son: brume } = await api.monde.son(artiste, { titre: "Brume" }));
});

describe("projets (lignes 43 à 48)", () => {
  it("201 avec Location, puis lecture, liste, modification et suppression", async () => {
    const cree = attendu(
      "creerProjet",
      201,
      await requete("POST", "/v1/projets", { payload: { titre: "Avant l'aube", type: "ep" } }),
    );
    const projet = cree.json<{ id: string; liens: Record<string, { href: string }> }>();
    expect(cree.headers.location).toBe(`/v1/projets/${projet.id}`);
    expect(projet).toMatchObject({ titre: "Avant l'aube", valide: false, tracklist: [] });
    expect(projet.liens.validation).toEqual({
      href: `/v1/projets/${projet.id}/validation`,
      methode: "POST",
    });

    attendu("lireProjet", 200, await requete("GET", `/v1/projets/${projet.id}`));
    const liste = attendu(
      "listerProjets",
      200,
      await requete("GET", "/v1/projets?type=ep&tri=titre"),
    );
    expect(liste.json()).toMatchObject({
      elements: [{ id: projet.id, sons: 0, valide: false, visibilite: "privee" }],
      pagination: { page: 1, limit: 20, total: 1 },
    });
    const modifie = attendu(
      "modifierProjet",
      200,
      await requete("PATCH", `/v1/projets/${projet.id}`, {
        payload: { titre: "À l'aube", visibilite: "programmee", sortiePrevueLe: "2027-03-27" },
      }),
    );
    expect(modifie.json()).toMatchObject({ titre: "À l'aube", sortiePrevueLe: "2027-03-27" });

    attendu("supprimerProjet", 204, await requete("DELETE", `/v1/projets/${projet.id}`));
    attendu("lireProjet", 404, await requete("GET", `/v1/projets/${projet.id}`));
  });

  it("401 sans session, 422 programmé sans date, 404 pour un autre artiste", async () => {
    attendu(
      "creerProjet",
      401,
      await requete("POST", "/v1/projets", {
        session: "",
        payload: { titre: "Avant l'aube", type: "ep" },
      }),
    );
    const sansDate = await requete("POST", "/v1/projets", {
      payload: { titre: "Avant l'aube", type: "ep", visibilite: "programmee" },
    });
    attendu("creerProjet", 422, sansDate);
    expect(problemeDe(sansDate).type).toBe(TYPE("valeurs-invalides"));

    const id = await creerProjet();
    const { session: autre } = await connecterArtiste(api, "autre@example.com");
    attendu("lireProjet", 404, await requete("GET", `/v1/projets/${id}`, { session: autre }));
  });

  it("200 pochette PNG, 415 pour autre chose", async () => {
    const id = await creerProjet();
    const png = attendu(
      "remplacerPochetteProjet",
      200,
      await requete("PUT", `/v1/projets/${id}/pochette`, {
        type: "image/png",
        payload: Buffer.from(octetsPng()),
      }),
    );
    expect(png.json<{ pochetteUrl: string }>().pochetteUrl).toContain(`projets/${id}/pochette`);
    attendu(
      "remplacerPochetteProjet",
      415,
      await requete("PUT", `/v1/projets/${id}/pochette`, {
        type: "image/gif",
        payload: Buffer.from("GIF89a"),
      }),
    );
  });
});

describe("sons du projet et tracklist (lignes 35, 49, 50, 53, 54)", () => {
  it("remplace la liste, valide, refuse en 409, déverrouille", async () => {
    const id = await creerProjet();
    attendu("validerTracklist", 422, await requete("POST", `/v1/projets/${id}/validation`));
    const liste = attendu(
      "remplacerSonsDuProjet",
      200,
      await remplacer(id, [
        { sonId: brume.id, decision: "candidat" },
        { sonId: minuit.id, decision: "retenu" },
      ]),
    );
    expect(liste.json()).toMatchObject({
      elements: [
        { position: 1, sonId: brume.id, titre: "Brume", decision: "candidat", ecoutes: 0 },
        { position: 2, sonId: minuit.id, decision: "retenu", tauxEcouteComplete: null },
      ],
    });
    attendu("listerSonsDuProjet", 200, await requete("GET", `/v1/projets/${id}/sons`));
    const projets = attendu(
      "listerProjetsDuSon",
      200,
      await requete("GET", `/v1/sons/${minuit.id}/projets`),
    );
    expect(projets.json()).toEqual({
      elements: [{ id, type: "ep", titre: "Avant l'aube", decision: "retenu" }],
    });

    const validation = attendu(
      "validerTracklist",
      201,
      await requete("POST", `/v1/projets/${id}/validation`),
    );
    expect(validation.json()).toMatchObject({ projetId: id, tracklist: [minuit.id] });
    const deja = await requete("POST", `/v1/projets/${id}/validation`);
    attendu("validerTracklist", 409, deja);
    expect(problemeDe(deja).type).toBe(TYPE("projet-deja-valide"));
    const verrou = await remplacer(id, []);
    attendu("remplacerSonsDuProjet", 409, verrou);
    expect(problemeDe(verrou).type).toBe(TYPE("projet-valide"));
    const lu = await requete("GET", `/v1/projets/${id}`);
    expect(lu.json()).toMatchObject({ valide: true, tracklist: [minuit.id] });

    attendu("deverrouillerTracklist", 204, await requete("DELETE", `/v1/projets/${id}/validation`));
    attendu("remplacerSonsDuProjet", 200, await remplacer(id, []));
  });

  it("422 son-inconnu pour le son d'un autre, 422 pour un doublon", async () => {
    const id = await creerProjet();
    const autre = await api.monde.artiste({ email: "autre@example.com" as never });
    const { son: sien } = await api.monde.son(autre);
    const inconnu = await remplacer(id, [{ sonId: sien.id, decision: "retenu" }]);
    attendu("remplacerSonsDuProjet", 422, inconnu);
    expect(problemeDe(inconnu).type).toBe(TYPE("son-inconnu"));
    const doublon = await remplacer(id, [
      { sonId: minuit.id, decision: "retenu" },
      { sonId: minuit.id, decision: "ecarte" },
    ]);
    attendu("remplacerSonsDuProjet", 422, doublon);
  });
});

describe("statistiques (lignes 51, 52, 75, 76)", () => {
  it("classement et chiffres du projet, avec cache privé d'une minute, ETag et 304 (M9a)", async () => {
    const id = await creerProjet();
    await remplacer(id, [
      { sonId: minuit.id, decision: "retenu" },
      { sonId: brume.id, decision: "ecarte" },
    ]);
    const classement = attendu(
      "lireClassement",
      200,
      await requete("GET", `/v1/projets/${id}/classement?critere=votes`),
    );
    expect(classement.json()).toMatchObject({
      critere: "votes",
      elements: [{ rang: 1, sonId: minuit.id, score: 0, tauxEcouteComplete: null }],
    });
    expect(classement.headers["cache-control"]).toBe("private, max-age=60");
    expect(classement.headers.etag).toMatch(/^"[\w-]{27}"$/u);
    const etag = String(classement.headers.etag);
    const inchange = attendu(
      "lireClassement",
      304,
      await requete("GET", `/v1/projets/${id}/classement?critere=votes`, {
        entetes: { "if-none-match": etag },
      }),
    );
    expect(inchange.body).toBe("");
    expect(inchange.headers.etag).toBe(etag);
    attendu(
      "lireClassement",
      200,
      await requete("GET", `/v1/projets/${id}/classement?critere=votes`, {
        entetes: { "if-none-match": '"perime"' },
      }),
    );
    attendu(
      "lireClassement",
      422,
      await requete("GET", `/v1/projets/${id}/classement?critere=ecoute`),
    );
    // L'en-tête suit le contrat : au plus 100 caractères, sans caractère de contrôle (fuzzing).
    for (const invalide of ["x".repeat(101), '"a\tb"']) {
      const refuse = attendu(
        "lireClassement",
        422,
        await requete("GET", `/v1/projets/${id}/classement?critere=votes`, {
          entetes: { "if-none-match": invalide },
        }),
      );
      expect(refuse.json()).toMatchObject({
        type: expect.stringContaining("filtre-invalide") as unknown,
        detail: "Paramètre refusé : if-none-match.",
      });
    }

    const stats = attendu(
      "lireStatistiquesProjet",
      200,
      await requete("GET", `/v1/projets/${id}/statistiques?depuis=2026-12-01T00:00:00Z`),
    );
    expect(stats.json()).toEqual({
      projetId: id,
      ecoutes: 0,
      auditeurs: 0,
      auditeursAnonymes: 0,
      tauxEcouteComplete: null,
      votes: 0,
    });
    const inverse = await requete(
      "GET",
      `/v1/projets/${id}/statistiques?depuis=2026-12-10T00:00:00Z&jusqu_a=2026-12-01T00:00:00Z`,
    );
    attendu("lireStatistiquesProjet", 422, inverse);
    expect(problemeDe(inverse).type).toBe(TYPE("filtre-invalide"));
  });

  it("statistiques d'un son, par version ; comparaison de versions en liste", async () => {
    const mix2 = await api.monde.version(minuit, { libelle: "Mix 2", position: 1 });
    const stats = attendu(
      "lireStatistiquesSon",
      200,
      await requete("GET", `/v1/sons/${minuit.id}/statistiques?version_id=${mix1.id}`),
    );
    expect(stats.json()).toMatchObject({
      sonId: minuit.id,
      versionId: mix1.id,
      periode: { depuis: null, jusqua: null },
      ecoutes: 0,
      assezDeDonnees: false,
      pic: null,
      lecturesParPassage: { pasMs: 1000 },
    });
    expect(stats.headers["cache-control"]).toBe("private, max-age=60");

    const comparaison = attendu(
      "comparerVersions",
      200,
      await requete("GET", `/v1/sons/${minuit.id}/comparaison?versions=${mix2.id},${mix1.id}`),
    );
    expect(
      comparaison.json<{ versions: { libelle: string }[] }>().versions.map((v) => v.libelle),
    ).toEqual(["Mix 2", "Mix 1"]);
    attendu("comparerVersions", 200, await requete("GET", `/v1/sons/${minuit.id}/comparaison`));
    const { son: autre } = await api.monde.son(artiste);
    const etrangere = await requete(
      "GET",
      `/v1/sons/${minuit.id}/comparaison?versions=${mix1.id},${autre.versionPrincipaleId}`,
    );
    attendu("comparerVersions", 422, etrangere);
    expect(problemeDe(etrangere).type).toBe(TYPE("filtre-invalide"));
    attendu(
      "lireStatistiquesSon",
      404,
      await requete("GET", `/v1/sons/${brume.id}/statistiques?version_id=${mix1.id}`),
    );
  });
});
