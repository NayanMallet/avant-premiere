import { DejaVote } from "@avant-premiere/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { depotsDrizzle, UniteDeTravailDrizzle } from "../../src/depots/unite-de-travail.js";
import { IdentifiantsTypeId } from "../../src/services/identifiants.js";

import { demarrerBase } from "./base-de-test.js";

import type { BaseDeTest } from "./base-de-test.js";
import type {
  Commentaire,
  Compte,
  Depots,
  Ecoute,
  Email,
  IdCompte,
  Invite,
  Partage,
  Prenom,
  Slug,
  Son,
  Sondage,
} from "@avant-premiere/core";

const ids = new IdentifiantsTypeId();
const MAINTENANT = new Date("2026-12-11T09:00:00.000Z");
const PLUS_TARD = new Date("2026-12-20T09:00:00.000Z");
const PAGE = { page: 1, limit: 20 };

let base: BaseDeTest;
let depots: Depots;

beforeAll(async () => {
  base = await demarrerBase();
  depots = depotsDrizzle(base.connexion.base);
});
afterAll(async () => {
  await base.arreter();
});
beforeEach(async () => {
  await base.vider();
});

async function artiste(email = "nayan@example.com", nomScene = "Nayan"): Promise<Compte> {
  const compte: Compte = {
    id: ids.generer("compte"),
    email: email as Email,
    prenom: "Nayan" as Prenom,
    role: "artiste",
    langue: "fr",
    motDePasseHache: "hache",
    creeLe: MAINTENANT,
    suppressionPrevueLe: null,
  };
  await depots.comptes.ajouter(compte);
  await depots.artistes.ajouterAvecAdresseLibre(
    { compteId: compte.id, nomScene, creeLe: MAINTENANT },
    [email.split("@")[0] as Slug],
  );
  return compte;
}

async function son(artisteId: IdCompte): Promise<Son> {
  const nouveau: Son = {
    id: ids.generer("son"),
    artisteId,
    titre: "Minuit sur la Garonne",
    visibilite: "privee",
    publieLe: null,
    slug: null,
    genre: null,
    tags: [],
    description: null,
    artistes: [],
    sections: [],
    commentairesAutorises: true,
    votesAutorises: true,
    telechargementAutorise: false,
    tempo: null,
    tonalite: null,
    enregistreLe: null,
    credits: null,
    paroles: null,
    pochetteCle: null,
    versionPrincipaleId: ids.generer("version"),
    creeLe: MAINTENANT,
  };
  await new UniteDeTravailDrizzle(base.connexion.base).executer(async (transaction) => {
    await transaction.sons.ajouter(nouveau);
    await transaction.versions.ajouter({
      id: nouveau.versionPrincipaleId,
      sonId: nouveau.id,
      libelle: "Mix 1",
      position: 0,
      statut: "pret",
      dureeMs: 192_000,
      cleOriginal: "original",
      cleEcoute: "ecoute.m4a",
      cleFormeOnde: null,
      messageEchec: null,
      ecouteeLe: null,
      ajouteeLe: MAINTENANT,
    });
  });
  return nouveau;
}

async function partage(
  artisteId: IdCompte,
  cible: Son,
  surcharges: Partial<Partage> = {},
): Promise<Partage> {
  const id = ids.generer("partage");
  const nouveau: Partage = {
    id,
    artisteId,
    nomSceneArtiste: "Nayan",
    cible: { type: "son", id: cible.id },
    empreinteJeton: `empreinte-${id}`,
    jetonChiffre: `v1.chiffre-${id}`,
    sondageId: null,
    expireLe: PLUS_TARD,
    revoqueLe: null,
    motifRevocation: null,
    masqueLe: null,
    ecoutesMax: 50,
    ecoutesUtilisees: 0,
    commentairesAutorises: true,
    anonymatAutorise: true,
    aveugle: true,
    creeLe: MAINTENANT,
    ...surcharges,
  };
  await depots.partages.ajouter(nouveau);
  return nouveau;
}

async function invite(partageId: Partage["id"]): Promise<Invite> {
  const nouveau: Invite = {
    id: ids.generer("invite"),
    empreinteJeton: `invite-${ids.generer("invite")}`,
    partageId,
    prenom: "Léa" as Prenom,
    anonyme: false,
    compteId: null,
    creeLe: MAINTENANT,
  };
  await depots.invites.ajouter(nouveau);
  return nouveau;
}

function commentaire(
  cible: Son,
  auteur: Invite,
  positionMs: number,
  surcharges: Partial<Commentaire> = {},
): Commentaire {
  return {
    id: ids.generer("commentaire"),
    sonId: cible.id,
    versionId: cible.versionPrincipaleId,
    partageId: auteur.partageId,
    compteId: null,
    inviteId: auteur.id,
    auteur: { prenom: "Léa" as Prenom, anonyme: false },
    positionMs,
    texte: `À ${String(positionMs)} ms`,
    creeLe: MAINTENANT,
    ...surcharges,
  };
}

function sondage(artisteId: IdCompte, cible: Son, surcharges: Partial<Sondage> = {}): Sondage {
  return {
    id: ids.generer("sondage"),
    artisteId,
    question: "Quelle intro ?",
    options: [
      {
        id: ids.generer("option"),
        libelle: "Mix 1",
        cible: { type: "version", versionId: cible.versionPrincipaleId },
      },
      {
        id: ids.generer("option"),
        libelle: "Intro courte",
        cible: { type: "extrait", sonId: cible.id, debutMs: 0, finMs: 15_000 },
      },
    ],
    aveugle: false,
    clotureLe: null,
    closLe: null,
    resultatsVisibles: "apres_vote",
    creeLe: MAINTENANT,
    ...surcharges,
  };
}

describe("dépôt des commentaires", () => {
  it("trie par position et identifiant, pagine par curseur, filtre par plage", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const lea = await invite((await partage(nayan.id, minuit)).id);
    for (const position of [90_000, 1000, 150_000, 90_000]) {
      await depots.commentaires.ajouter(commentaire(minuit, lea, position));
    }

    const tous = await depots.commentaires.lister(minuit.id, { type: "tout" }, {}, 10);
    expect(tous.map((c) => c.positionMs)).toEqual([1000, 90_000, 90_000, 150_000]);
    const [, deuxieme] = tous;
    if (deuxieme === undefined) throw new Error("Commentaire absent.");
    const suite = await depots.commentaires.lister(
      minuit.id,
      { type: "tout" },
      { apres: { positionMs: deuxieme.positionMs, id: deuxieme.id } },
      10,
    );
    expect(suite.map((c) => c.id)).toEqual(tous.slice(2).map((c) => c.id));
    const plage = await depots.commentaires.lister(
      minuit.id,
      { type: "tout" },
      { depuisMs: 50_000, jusquAMs: 100_000 },
      10,
    );
    expect(plage).toHaveLength(2);
  });

  it("un proche lit son partage et l'artiste, pas un autre partage ; l'auteur est relu", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const premier = await partage(nayan.id, minuit);
    const lea = await invite(premier.id);
    const tom = await invite((await partage(nayan.id, minuit)).id);
    await depots.commentaires.ajouter(
      commentaire(minuit, lea, 1000, { auteur: { prenom: null, anonyme: true } }),
    );
    await depots.commentaires.ajouter(commentaire(minuit, tom, 2000));
    await depots.commentaires.ajouter(
      commentaire(minuit, lea, 3000, { partageId: null, inviteId: null, compteId: nayan.id }),
    );

    const vus = await depots.commentaires.lister(
      minuit.id,
      { type: "partage", partageId: premier.id, artisteId: nayan.id },
      {},
      10,
    );
    expect(vus.map((c) => c.positionMs)).toEqual([1000, 3000]);
    expect(vus[0]?.auteur).toEqual({ prenom: null, anonyme: true });
    expect(
      await depots.commentaires.aCommente(minuit.id, { compteId: null, inviteId: lea.id }),
    ).toBe(true);
    expect(
      await depots.commentaires.aCommente(minuit.id, { compteId: null, inviteId: tom.id }),
    ).toBe(true);
    await depots.commentaires.supprimer(vus[0]?.id ?? "c_0");
    expect(await depots.commentaires.trouverParId(vus[0]?.id ?? "c_0")).toBeNull();
  });
});

describe("dépôt des commentaires : portée publique et votants", () => {
  it("un son public ne montre que les commentaires hors partage ; un compte a commenté", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const lea = await invite((await partage(nayan.id, minuit)).id);
    const tom = await artiste("tom@example.com", "Tom");
    await depots.commentaires.ajouter(commentaire(minuit, lea, 1000));
    await depots.commentaires.ajouter(
      commentaire(minuit, lea, 2000, { partageId: null, inviteId: null, compteId: tom.id }),
    );

    const publics = await depots.commentaires.lister(minuit.id, { type: "public" }, {}, 10);
    expect(publics.map((c) => c.positionMs)).toEqual([2000]);
    const parVersion = await depots.commentaires.lister(
      minuit.id,
      { type: "tout" },
      { versionId: minuit.versionPrincipaleId },
      10,
    );
    expect(parVersion).toHaveLength(2);
    expect(
      await depots.commentaires.aCommente(minuit.id, { compteId: tom.id, inviteId: null }),
    ).toBe(true);
    expect(await depots.commentaires.aCommente(minuit.id, { compteId: null, inviteId: null })).toBe(
      false,
    );
  });
});

describe("écran 16 : suivi d'un proche sur un lien", () => {
  it("relit ses écoutes par ce lien dans l'ordre et compte ses commentaires par son", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const brume = await son(nayan.id);
    const lien = await partage(nayan.id, minuit);
    const lea = await invite(lien.id);
    const tom = await invite(lien.id);
    const ecoute = (cible: Son, qui: Invite, ouverteLe: Date): Ecoute => ({
      id: ids.generer("ecoute"),
      sonId: cible.id,
      versionId: cible.versionPrincipaleId,
      partageId: lien.id,
      compteId: null,
      inviteId: qui.id,
      positionMs: 1000,
      segmentSuivant: 1,
      ouverteLe,
    });
    const tard = ecoute(minuit, lea, PLUS_TARD);
    const tot = ecoute(brume, lea, MAINTENANT);
    await depots.ecoutes.ajouter(tard);
    await depots.ecoutes.ajouter(tot);
    await depots.ecoutes.ajouter(ecoute(minuit, tom, MAINTENANT));
    await depots.commentaires.ajouter(commentaire(minuit, lea, 1000));
    await depots.commentaires.ajouter(commentaire(minuit, lea, 2000));
    await depots.commentaires.ajouter(commentaire(brume, tom, 3000));

    const votant = { compteId: null, inviteId: lea.id };
    const miennes = await depots.ecoutes.duVotant(lien.id, votant);
    expect(miennes.map((e) => e.id)).toEqual([tot.id, tard.id]);
    expect(await depots.ecoutes.duVotant(lien.id, { compteId: nayan.id, inviteId: null })).toEqual(
      [],
    );
    const compte = await depots.commentaires.compterDuVotant([minuit.id, brume.id], votant);
    expect([...compte]).toEqual([[minuit.id, 2]]);
    expect(
      await depots.commentaires.compterDuVotant([minuit.id], { compteId: null, inviteId: null }),
    ).toEqual(new Map());
    expect(await depots.commentaires.compterDuVotant([], votant)).toEqual(new Map());
    const parSon = await depots.commentaires.compterParSon([minuit.id, brume.id]);
    expect(parSon).toEqual(
      new Map([
        [minuit.id, 2],
        [brume.id, 1],
      ]),
    );
    expect(await depots.commentaires.compterParSon([])).toEqual(new Map());
  });
});

describe("dépôt des sondages et des votes", () => {
  it("R1 — un compte ne vote qu'une fois ; sans identité, aucun vote n'est trouvé", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const cree = sondage(nayan.id, minuit);
    await depots.sondages.ajouter(cree);
    const tom = await artiste("tom@example.com", "Tom");
    const vote = {
      sondageId: cree.id,
      optionId: cree.options[0]?.id ?? "o_0",
      compteId: tom.id,
      inviteId: null,
      voteLe: MAINTENANT,
    };

    await depots.votes.ajouter(vote);
    await expect(depots.votes.ajouter(vote)).rejects.toBeInstanceOf(DejaVote);
    expect(
      (await depots.votes.trouver(cree.id, { compteId: tom.id, inviteId: null }))?.compteId,
    ).toBe(tom.id);
    expect(await depots.votes.trouver(cree.id, { compteId: null, inviteId: null })).toBeNull();
  });

  it("une autre erreur de la base n'est pas prise pour un double vote", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const fantome = sondage(nayan.id, minuit);

    const erreur = await depots.votes
      .ajouter({
        sondageId: fantome.id,
        optionId: fantome.options[0]?.id ?? "o_0",
        compteId: nayan.id,
        inviteId: null,
        voteLe: MAINTENANT,
      })
      .catch((probleme: unknown) => probleme);
    expect(erreur).toBeInstanceOf(Error);
    expect(erreur).not.toBeInstanceOf(DejaVote);
  });

  it("liste tous les sondages sans filtre, et rien pour un artiste qui n'en a pas", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    await depots.sondages.ajouter(sondage(nayan.id, minuit));
    await depots.sondages.ajouter(
      sondage(nayan.id, minuit, { closLe: MAINTENANT, creeLe: new Date(0) }),
    );
    const tom = await artiste("tom@example.com", "Tom");

    const tous = await depots.sondages.lister(nayan.id, undefined, MAINTENANT, PAGE);
    expect(tous.total).toBe(2);
    expect(await depots.sondages.lister(tom.id, undefined, MAINTENANT, PAGE)).toEqual({
      elements: [],
      total: 0,
    });
  });

  it("relit un sondage et ses options dans l'ordre, version comme extrait", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const cree = sondage(nayan.id, minuit);
    await depots.sondages.ajouter(cree);

    expect(await depots.sondages.trouverParId(cree.id)).toEqual(cree);
  });

  it("R1 — de deux votes simultanés d'un même invité, un seul passe ; le changement remplace", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const cree = sondage(nayan.id, minuit);
    await depots.sondages.ajouter(cree);
    const lea = await invite((await partage(nayan.id, minuit, { sondageId: cree.id })).id);
    const [a, b] = cree.options;
    if (a === undefined || b === undefined) throw new Error("Options absentes.");
    const vote = (optionId: typeof a.id) => ({
      sondageId: cree.id,
      optionId,
      compteId: null,
      inviteId: lea.id,
      voteLe: MAINTENANT,
    });

    const resultats = await Promise.allSettled([
      depots.votes.ajouter(vote(a.id)),
      depots.votes.ajouter(vote(b.id)),
    ]);
    expect(resultats.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const refus = resultats.find((r) => r.status === "rejected");
    expect(refus?.status === "rejected" && refus.reason instanceof DejaVote).toBe(true);
    await depots.votes.changer(vote(a.id));
    expect(await depots.votes.compter(cree.id)).toEqual(new Map([[a.id, 1]]));
    expect(
      (await depots.votes.trouver(cree.id, { compteId: null, inviteId: lea.id }))?.optionId,
    ).toBe(a.id);
  });

  it("liste ouverts et clos avec leurs votants ; ne clôt qu'une fois", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const ouvert = sondage(nayan.id, minuit);
    const date = sondage(nayan.id, minuit, {
      question: "Échue",
      clotureLe: new Date(MAINTENANT.getTime() - 1000),
      creeLe: new Date(MAINTENANT.getTime() - 60_000),
    });
    await depots.sondages.ajouter(ouvert);
    await depots.sondages.ajouter(date);
    const lea = await invite((await partage(nayan.id, minuit)).id);
    await depots.votes.ajouter({
      sondageId: ouvert.id,
      optionId: ouvert.options[0]?.id ?? "o_0",
      compteId: null,
      inviteId: lea.id,
      voteLe: MAINTENANT,
    });

    const ouverts = await depots.sondages.lister(nayan.id, "ouvert", MAINTENANT, PAGE);
    expect(ouverts.elements.map((l) => [l.sondage.id, l.votants])).toEqual([[ouvert.id, 1]]);
    const clos = await depots.sondages.lister(nayan.id, "clos", MAINTENANT, PAGE);
    expect(clos.elements.map((l) => l.sondage.id)).toEqual([date.id]);
    expect(await depots.sondages.clore(ouvert.id, MAINTENANT)).toBe(true);
    expect(await depots.sondages.clore(ouvert.id, MAINTENANT)).toBe(false);
  });

  it("un auditeur connecté retrouve les partages par lesquels il a écouté", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const ecoute = await partage(nayan.id, minuit);
    await partage(nayan.id, minuit);
    const tom = await artiste("tom@example.com", "Tom");
    await depots.ecoutes.ajouter({
      id: ids.generer("ecoute"),
      sonId: minuit.id,
      versionId: minuit.versionPrincipaleId,
      partageId: ecoute.id,
      compteId: tom.id,
      inviteId: null,
      positionMs: 0,
      segmentSuivant: 1,
      ouverteLe: MAINTENANT,
    });

    expect((await depots.partages.ecoutesParCompte(tom.id)).map((p) => p.id)).toEqual([ecoute.id]);
  });
});
