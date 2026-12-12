import { beforeEach, describe, expect, it } from "vitest";

import { connecterArtiste, cookie, creerApi, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";
import type { Compte, Son, Version } from "@avant-premiere/core";

let api: Api;
let session: string;
let artiste: Compte;
let son: Son;
let principale: Version;
let mix2: Version;

beforeEach(async () => {
  api = await creerApi();
  ({ compte: artiste, session } = await connecterArtiste(api));
  ({ son, principale } = await api.monde.son(artiste));
  mix2 = await api.monde.version(son, { libelle: "Mix 2", position: 1 });
});

type Methode = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

function requete(
  method: Methode,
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

/** Un proche arrivé par ce lien, qui a choisi d'apparaître sous son prénom. */
async function proche(jeton: string, prenom = "Léa"): Promise<Record<string, string>> {
  const reponse = await requete("POST", "/v1/invites", { jetonPartage: jeton }, {});
  const invite = { invite: cookie(reponse, "invite") ?? "" };
  await requete("PATCH", "/v1/invites/moi", { prenom, anonyme: false }, invite);
  return invite;
}

async function sondage(corps: object = {}): Promise<string> {
  const reponse = await requete("POST", "/v1/sondages", {
    question: "Quel mix préfères-tu ?",
    options: [
      { libelle: "Mix 1 · basse ronde", versionId: principale.id },
      { libelle: "Mix 2 · voix en avant", versionId: mix2.id },
    ],
    ...corps,
  });
  return reponse.json<{ id: string }>().id;
}

function commenter(cookies: Record<string, string>, corps: object = {}) {
  return requete(
    "POST",
    `/v1/sons/${son.id}/commentaires`,
    { positionMs: 74_000, versionId: principale.id, texte: "Le refrain ici, frissons.", ...corps },
    cookies,
  );
}

describe("commentaires (lignes 65 à 67)", () => {
  it("201 : un proche commente à un instant ; Location et auteur sans identifiant", async () => {
    const lea = await proche(await partager());

    const reponse = await commenter(lea);

    expect(reponse.statusCode).toBe(201);
    const corps = reponse.json<{ id: string }>();
    expect(reponse.headers.location).toBe(`/v1/commentaires/${corps.id}`);
    expect(corps).toMatchObject({ auteur: { prenom: "Léa", anonyme: false }, positionMs: 74_000 });
    verifierContrat("commenterSon", reponse);
  });

  it("403 commentaires désactivés, 422 hors du son, 410 lien révoqué, 404 inconnu", async () => {
    const ferme = await proche(await partager({ commentairesAutorises: false }));
    const desactive = await commenter(ferme);
    expect(problemeDe(desactive).type).toBe(TYPE("commentaires-desactives"));
    verifierContrat("commenterSon", desactive);

    const jeton = await partager();
    const lea = await proche(jeton);
    const hors = await commenter(lea, { positionMs: 500_000 });
    expect(problemeDe(hors).type).toBe(TYPE("position-hors-duree"));
    verifierContrat("commenterSon", hors);

    await requete("POST", `/v1/partages/${jeton}/revocation`, {});
    const revoque = await commenter(lea);
    expect(revoque.statusCode).toBe(410);
    verifierContrat("commenterSon", revoque);

    const inconnu = await commenter({});
    expect(inconnu.statusCode).toBe(404);
    verifierContrat("commenterSon", inconnu);
  });

  it("R4 — à l'aveugle, la liste est vide avant son propre avis, puis paginée par curseur", async () => {
    const jeton = await partager({ aveugle: true });
    const lea = await proche(jeton);
    const tom = await proche(jeton, "Tom");
    await commenter(tom, { positionMs: 1000, texte: "Un" });
    await commenter(tom, { positionMs: 2000, texte: "Deux" });

    const avant = await requete("GET", `/v1/sons/${son.id}/commentaires`, undefined, lea);
    expect(avant.json()).toMatchObject({ elements: [], visiblesApresTonAvis: true });
    verifierContrat("listerCommentaires", avant);

    await commenter(lea, { positionMs: 3000, texte: "Trois" });
    const page = await requete("GET", `/v1/sons/${son.id}/commentaires?limit=2`, undefined, lea);
    const corps = page.json<{ elements: { texte: string }[]; pagination: { suivant: string } }>();
    expect(corps.elements.map((c) => c.texte)).toEqual(["Un", "Deux"]);
    verifierContrat("listerCommentaires", page);
    const suite = await requete("GET", corps.pagination.suivant, undefined, lea);
    expect(suite.json()).toMatchObject({
      elements: [{ texte: "Trois" }],
      pagination: { limit: 2, suivant: null },
    });

    const forge = await requete("GET", `/v1/sons/${son.id}/commentaires?apres=x`, undefined, lea);
    expect(problemeDe(forge).type).toBe(TYPE("filtre-invalide"));
    verifierContrat("listerCommentaires", forge);
  });

  it("204 pour l'auteur, 403 pour un autre proche du même lien", async () => {
    const jeton = await partager();
    const lea = await proche(jeton);
    const tom = await proche(jeton, "Tom");
    const { id } = (await commenter(lea)).json<{ id: string }>();

    const refuse = await requete("DELETE", `/v1/commentaires/${id}`, undefined, tom);
    expect(problemeDe(refuse).type).toBe(TYPE("acces-refuse"));
    verifierContrat("supprimerCommentaire", refuse);
    const supprime = await requete("DELETE", `/v1/commentaires/${id}`, undefined, lea);
    expect(supprime.statusCode).toBe(204);
    verifierContrat("supprimerCommentaire", supprime);
  });
});

describe("sondages (lignes 68 à 74)", () => {
  it("201 à la création ; le lien du proche annonce le sondage et les commentaires", async () => {
    const reponse = await requete("POST", "/v1/sondages", {
      question: "Quelle intro ?",
      options: [
        { libelle: "Courte", sonId: son.id, debutMs: 0, finMs: 15_000 },
        { libelle: "Longue", sonId: son.id, debutMs: 0, finMs: 30_000 },
      ],
      aveugle: true,
      resultatsVisibles: "artiste",
    });
    expect(reponse.statusCode).toBe(201);
    const { id } = reponse.json<{ id: string }>();
    expect(reponse.headers.location).toBe(`/v1/sondages/${id}`);
    verifierContrat("creerSondage", reponse);

    const jeton = await partager({ sondageId: id });
    const ouvert = await requete("GET", `/v1/partages/${jeton}`, undefined, {});
    expect(ouvert.json()).toMatchObject({
      liens: {
        sondage: { href: `/v1/sondages/${id}` },
        commentaires: { href: `/v1/sons/${son.id}/commentaires` },
      },
      sondage: { id, statut: "ouvert" },
    });
    verifierContrat("ouvrirPartage", ouvert);
  });

  it("422 : une seule option, ou un extrait qui déborde du son", async () => {
    const seule = await requete("POST", "/v1/sondages", {
      question: "?",
      options: [{ libelle: "A", versionId: principale.id }],
    });
    expect(seule.statusCode).toBe(422);
    verifierContrat("creerSondage", seule);
    const deborde = await requete("POST", "/v1/sondages", {
      question: "Quelle fin ?",
      options: [
        { libelle: "A", sonId: son.id, debutMs: 180_000, finMs: 400_000 },
        { libelle: "B", versionId: principale.id },
      ],
    });
    expect(problemeDe(deborde).type).toBe(TYPE("position-hors-duree"));
    verifierContrat("creerSondage", deborde);
  });

  it("voter, 409 au second vote, changer, lire les résultats, clore", async () => {
    const id = await sondage();
    const lea = await proche(await partager({ sondageId: id }));
    const lu = await requete("GET", `/v1/sondages/${id}`, undefined, lea);
    expect(lu.json()).toMatchObject({ statut: "ouvert", liens: { voter: { methode: "POST" } } });
    verifierContrat("lireSondage", lu);
    const [premiere, seconde] = lu.json<{ options: { id: string }[] }>().options;

    const cache = await requete("GET", `/v1/sondages/${id}/resultats`, undefined, lea);
    expect(problemeDe(cache).type).toBe(TYPE("resultats-non-visibles"));
    verifierContrat("lireResultats", cache);

    const vote = await requete("POST", `/v1/sondages/${id}/votes`, { optionId: premiere?.id }, lea);
    expect(vote.statusCode).toBe(201);
    verifierContrat("voter", vote);
    const double = await requete(
      "POST",
      `/v1/sondages/${id}/votes`,
      { optionId: seconde?.id },
      lea,
    );
    expect(problemeDe(double).type).toBe(TYPE("deja-vote"));
    verifierContrat("voter", double);
    const change = await requete(
      "PUT",
      `/v1/sondages/${id}/votes/moi`,
      { optionId: seconde?.id },
      lea,
    );
    expect(change.json()).toMatchObject({ optionId: seconde?.id });
    verifierContrat("changerVote", change);

    const resultats = await requete("GET", `/v1/sondages/${id}/resultats`, undefined, lea);
    expect(resultats.json()).toMatchObject({ votants: 1 });
    verifierContrat("lireResultats", resultats);

    const clos = await requete("POST", `/v1/sondages/${id}/cloture`, {});
    expect(clos.json()).toMatchObject({ sondageId: id, votants: 1 });
    verifierContrat("cloreSondage", clos);
    const encore = await requete("POST", `/v1/sondages/${id}/cloture`, {});
    expect(problemeDe(encore).type).toBe(TYPE("sondage-deja-clos"));
    verifierContrat("cloreSondage", encore);
    const tard = await requete(
      "PUT",
      `/v1/sondages/${id}/votes/moi`,
      { optionId: premiere?.id },
      lea,
    );
    expect(problemeDe(tard).type).toBe(TYPE("sondage-clos"));
    verifierContrat("changerVote", tard);

    const liste = await requete("GET", "/v1/sondages?statut=clos");
    expect(liste.json()).toMatchObject({ elements: [{ id, statut: "clos", votants: 1 }] });
    verifierContrat("listerSondages", liste);
  });

  it("422 option inconnue, 404 sans partage vers ce sondage ou sans vote à changer", async () => {
    const id = await sondage();
    const lea = await proche(await partager({ sondageId: id }));
    const tom = await proche(await partager());

    const inconnue = await requete(
      "POST",
      `/v1/sondages/${id}/votes`,
      { optionId: "o_00000000000000000000000000" },
      lea,
    );
    expect(problemeDe(inconnue).type).toBe(TYPE("option-inconnue"));
    verifierContrat("voter", inconnue);
    const cache = await requete("GET", `/v1/sondages/${id}`, undefined, tom);
    expect(cache.statusCode).toBe(404);
    verifierContrat("lireSondage", cache);
    const sansVote = await requete(
      "PUT",
      `/v1/sondages/${id}/votes/moi`,
      { optionId: "o_00000000000000000000000000" },
      lea,
    );
    expect(sansVote.statusCode).toBe(404);
    verifierContrat("changerVote", sansVote);
  });
});
