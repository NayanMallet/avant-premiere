import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { depotsDrizzle, UniteDeTravailDrizzle } from "../../src/depots/unite-de-travail.js";
import { IdentifiantsTypeId } from "../../src/services/identifiants.js";

import { demarrerBase } from "./base-de-test.js";

import type { BaseDeTest } from "./base-de-test.js";
import type {
  Compte,
  Depots,
  Ecoute,
  Email,
  IdCompte,
  Partage,
  Prenom,
  Projet,
  Segment,
  Slug,
  Son,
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

describe("dépôt des partages", () => {
  it("relit un partage complet, avec le nom de scène de l'artiste", async () => {
    const nayan = await artiste("nayan@example.com", "Nayan le rappeur");
    const ajoute = await partage(nayan.id, await son(nayan.id), {
      nomSceneArtiste: "Nayan le rappeur",
    });

    await expect(depots.partages.trouverParEmpreinte(ajoute.empreinteJeton)).resolves.toEqual(
      ajoute,
    );
    await expect(depots.partages.trouverParId(ajoute.id)).resolves.toEqual(ajoute);
  });

  it("liste mes partages, filtrés par son et par état, les plus récents d'abord", async () => {
    const nayan = await artiste();
    const chloe = await artiste("chloe@example.com", "Chloé");
    const minuit = await son(nayan.id);
    const brume = await son(nayan.id);
    const ancien = await partage(nayan.id, minuit);
    const recent = await partage(nayan.id, minuit, { creeLe: PLUS_TARD, expireLe: null });
    const expire = await partage(nayan.id, brume, { expireLe: MAINTENANT });
    const epuise = await partage(nayan.id, brume, { ecoutesMax: 1, ecoutesUtilisees: 1 });
    await partage(chloe.id, await son(chloe.id));

    const lister = (filtres = {}) =>
      depots.partages.lister(nayan.id, filtres, MAINTENANT, PAGE).then((page) => ({
        total: page.total,
        ids: page.elements.map((element) => element.id),
      }));

    expect((await lister()).total).toBe(4);
    expect((await lister({ cibleId: minuit.id })).ids).toEqual([recent.id, ancien.id]);
    expect((await lister({ actif: true })).ids).toEqual([recent.id, ancien.id]);
    expect((await lister({ actif: false })).ids.toSorted()).toEqual(
      [expire.id, epuise.id].toSorted(),
    );
    expect((await lister({ cibleType: "projet" })).total).toBe(0);
  });

  it("de deux révocations simultanées, une seule réussit", async () => {
    const nayan = await artiste();
    const ajoute = await partage(nayan.id, await son(nayan.id));

    const resultats = await Promise.all([
      depots.partages.revoquer(ajoute.id, MAINTENANT, "lien transféré"),
      depots.partages.revoquer(ajoute.id, MAINTENANT, null),
    ]);

    expect(resultats.toSorted()).toEqual([false, true]);
    const relu = await depots.partages.trouverParId(ajoute.id);
    expect(relu?.revoqueLe).toEqual(MAINTENANT);
  });

  it("ligne 87 — masque un lien une seule fois, hors de la liste mais pas de l'export", async () => {
    const nayan = await artiste();
    const expire = await partage(nayan.id, await son(nayan.id), { expireLe: MAINTENANT });
    const garde = await partage(nayan.id, await son(nayan.id));

    const resultats = await Promise.all([
      depots.partages.masquer(expire.id, MAINTENANT),
      depots.partages.masquer(expire.id, MAINTENANT),
    ]);

    expect(resultats.toSorted()).toEqual([false, true]);
    expect((await depots.partages.trouverParId(expire.id))?.masqueLe).toEqual(MAINTENANT);
    const liste = await depots.partages.lister(nayan.id, {}, MAINTENANT, PAGE);
    expect(liste.elements.map((element) => element.id)).toEqual([garde.id]);
    expect(liste.total).toBe(1);
    const tout = await depots.partages.lister(nayan.id, { avecMasques: true }, MAINTENANT, PAGE);
    expect(tout.total).toBe(2);
  });

  it("ne dépasse jamais ecoutesMax, même sous des écoutes simultanées", async () => {
    const nayan = await artiste();
    const ajoute = await partage(nayan.id, await son(nayan.id), { ecoutesMax: 3 });

    const resultats = await Promise.all(
      Array.from({ length: 10 }, () => depots.partages.consommerEcoute(ajoute.id)),
    );

    expect(resultats.filter(Boolean)).toHaveLength(3);
    expect((await depots.partages.trouverParId(ajoute.id))?.ecoutesUtilisees).toBe(3);
  });

  it("partage un projet, le relit, le filtre et le supprime avec le projet (ligne 47)", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const ep: Projet = {
      id: ids.generer("projet"),
      artisteId: nayan.id,
      titre: "Avant l'aube",
      type: "ep",
      sortiePrevueLe: null,
      genre: null,
      description: null,
      visibilite: "privee",
      placesVisees: null,
      pochetteCle: null,
      valideLe: null,
      creeLe: MAINTENANT,
    };
    await depots.projets.ajouter(ep);
    await partage(nayan.id, minuit);
    const duProjet = await partage(nayan.id, minuit, { cible: { type: "projet", id: ep.id } });

    expect(await depots.partages.trouverParId(duProjet.id)).toEqual(duProjet);
    const filtres = { cibleType: "projet", cibleId: ep.id } as const;
    const page = await depots.partages.lister(nayan.id, filtres, MAINTENANT, PAGE);
    expect(page.elements.map((element) => element.id)).toEqual([duProjet.id]);

    await depots.projets.supprimer(ep.id);
    await expect(depots.partages.trouverParId(duProjet.id)).resolves.toBeNull();
  });

  it("R17 — coupe puis rouvre les liens d'un compte en cours de suppression", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const avant = await partage(nayan.id, minuit, { revoqueLe: MAINTENANT, motifRevocation: null });
    const ouvert = await partage(nayan.id, minuit);
    const coupeLe = new Date(MAINTENANT.getTime() + 1_000);

    await depots.partages.revoquerTousDe(nayan.id, coupeLe, "Suppression.");
    await expect(depots.partages.trouverParId(ouvert.id)).resolves.toMatchObject({
      revoqueLe: coupeLe,
    });
    await expect(depots.partages.trouverParId(avant.id)).resolves.toMatchObject({
      revoqueLe: MAINTENANT,
      motifRevocation: null,
    });

    await depots.partages.retablirRevoques(nayan.id, coupeLe, "Suppression.");
    await expect(depots.partages.trouverParId(ouvert.id)).resolves.toMatchObject({
      revoqueLe: null,
    });
    await expect(depots.partages.trouverParId(avant.id)).resolves.toMatchObject({
      revoqueLe: MAINTENANT,
    });

    // L'effacement échu emporte le compte et, en cascade, ses sons et ses liens.
    await depots.comptes.enregistrer({ ...nayan, suppressionPrevueLe: coupeLe });
    await expect(depots.comptes.listerSuppressionsEchues(MAINTENANT)).resolves.toEqual([]);
    const echus = await depots.comptes.listerSuppressionsEchues(coupeLe);
    expect(echus.map((compte) => compte.id)).toEqual([nayan.id]);
    await depots.comptes.supprimer(nayan.id);
    await expect(depots.partages.trouverParId(ouvert.id)).resolves.toBeNull();
    await expect(depots.sons.trouverParId(minuit.id)).resolves.toBeNull();
  });

  it("supprime les partages d'un son supprimé (ligne 33)", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const ajoute = await partage(nayan.id, minuit);
    await depots.sons.supprimer(minuit.id);
    await expect(depots.partages.trouverParId(ajoute.id)).resolves.toBeNull();
  });
});

describe("dépôt des demandes de lien", () => {
  it("liste les demandes d'un partage, les plus récentes d'abord", async () => {
    const nayan = await artiste();
    const ajoute = await partage(nayan.id, await son(nayan.id));
    const demande = (prenom: string, demandeeLe: Date) => ({
      id: ids.generer("demande"),
      partageId: ajoute.id,
      prenom: prenom as Prenom,
      email: `${prenom.toLowerCase()}@example.com` as Email,
      demandeeLe,
    });
    const hugo = demande("Hugo", MAINTENANT);
    const lea = demande("Lea", PLUS_TARD);
    await depots.demandesLien.ajouter(hugo);
    await depots.demandesLien.ajouter(lea);

    await expect(depots.demandesLien.listerDuPartage(ajoute.id, PAGE)).resolves.toEqual({
      elements: [lea, hugo],
      total: 2,
    });
  });
});

describe("dépôts des écoutes et des segments", () => {
  async function ecoute(): Promise<Ecoute> {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const ajoute = await partage(nayan.id, minuit);
    const nouvelle: Ecoute = {
      id: ids.generer("ecoute"),
      sonId: minuit.id,
      versionId: minuit.versionPrincipaleId,
      partageId: ajoute.id,
      compteId: nayan.id,
      inviteId: null,
      positionMs: 0,
      segmentSuivant: 1,
      ouverteLe: MAINTENANT,
    };
    await depots.ecoutes.ajouter(nouvelle);
    return nouvelle;
  }

  it("ajoute, relit et avance une écoute", async () => {
    const ouverte = await ecoute();
    await expect(depots.ecoutes.trouverParId(ouverte.id)).resolves.toEqual(ouverte);

    const avancee = { ...ouverte, positionMs: 10_000, segmentSuivant: 2 };
    await depots.ecoutes.enregistrer(avancee);
    await expect(depots.ecoutes.trouverParId(ouverte.id)).resolves.toEqual(avancee);
  });

  it("ligne 16 — la bibliothèque : un son par ligne, repris à la dernière écoute", async () => {
    const premiere = await ecoute();
    const suivante = {
      ...premiere,
      id: ids.generer("ecoute"),
      positionMs: 72_000,
      ouverteLe: new Date(MAINTENANT.getTime() + 60_000),
    };
    await depots.ecoutes.ajouter(suivante);
    const lea = await artiste("lea@example.com", "Léa");
    const invite = {
      id: ids.generer("invite"),
      empreinteJeton: "invite-lea",
      partageId: premiere.partageId,
      prenom: null,
      anonyme: null,
      compteId: lea.id,
      creeLe: MAINTENANT,
    };
    await depots.invites.ajouter(invite);
    await depots.ecoutes.ajouter({
      ...premiere,
      id: ids.generer("ecoute"),
      compteId: null,
      inviteId: invite.id,
      positionMs: 4_000,
    });

    const nayan = premiere.compteId;
    if (nayan === null) throw new Error("Écoute sans compte.");
    const page = await depots.ecoutes.bibliotheque(nayan, "-ajouteLe", {
      page: 1,
      limit: 20,
    });
    expect(page).toEqual({
      total: 1,
      elements: [
        {
          sonId: premiere.sonId,
          titre: "Minuit sur la Garonne",
          artiste: { slug: "nayan", nomScene: "Nayan" },
          reprise: { versionId: premiere.versionId, positionMs: 72_000 },
          ajouteLe: MAINTENANT,
        },
      ],
    });
    const parInvite = await depots.ecoutes.bibliotheque(lea.id, "ajouteLe", { page: 1, limit: 5 });
    expect(parInvite.elements[0]?.reprise.positionMs).toBe(4_000);
    await expect(
      depots.ecoutes.bibliotheque(lea.id, "ajouteLe", { page: 2, limit: 5 }),
    ).resolves.toEqual({ total: 0, elements: [] });
  });

  it("refuse une écoute sans identité : ni compte ni invité", async () => {
    const ouverte = await ecoute();
    await expect(
      depots.ecoutes.ajouter({ ...ouverte, id: ids.generer("ecoute"), compteId: null }),
    ).rejects.toThrow();
  });

  it("R13 — un segment renvoyé, même en parallèle, n'est enregistré qu'une fois", async () => {
    const ouverte = await ecoute();
    const segment: Segment = {
      ecouteId: ouverte.id,
      numero: 1,
      versionId: ouverte.versionId,
      passages: [{ debutMs: 0, finMs: 10_000 }],
      positionMs: 10_000,
      recuLe: MAINTENANT,
    };

    const resultats = await Promise.all([
      depots.segments.ajouterSiNouveau(segment),
      depots.segments.ajouterSiNouveau({ ...segment, positionMs: 9000 }),
    ]);

    expect(resultats.filter((resultat) => resultat.cree)).toHaveLength(1);
    const renvoi = await depots.segments.ajouterSiNouveau(segment);
    expect(renvoi.cree).toBe(false);
    if (!renvoi.cree) expect(renvoi.existant.passages).toEqual(segment.passages);
  });
});
