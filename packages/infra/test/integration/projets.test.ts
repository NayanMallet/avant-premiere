import { AdresseDejaPrise } from "@avant-premiere/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { depotsDrizzle, UniteDeTravailDrizzle } from "../../src/depots/unite-de-travail.js";
import { IdentifiantsTypeId } from "../../src/services/identifiants.js";

import { demarrerBase } from "./base-de-test.js";

import type { BaseDeTest } from "./base-de-test.js";
import type {
  Compte,
  Depots,
  Email,
  IdCompte,
  Invite,
  Partage,
  Prenom,
  Slug,
  Projet,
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

function sondage(artisteId: IdCompte, cible: Son): Sondage {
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
  };
}

function projet(artisteId: IdCompte, surcharges: Partial<Projet> = {}): Projet {
  return {
    id: ids.generer("projet"),
    artisteId,
    titre: "Avant l'aube",
    type: "ep",
    sortiePrevueLe: "2027-03-27",
    genre: "rap",
    description: null,
    visibilite: "privee",
    placesVisees: 4,
    pochetteCle: null,
    valideLe: null,
    creeLe: MAINTENANT,
    ...surcharges,
  };
}

describe("dépôt des projets", () => {
  it("ajoute, relit, modifie, liste avec le nombre de sons et supprime", async () => {
    const nayan = await artiste();
    const autre = await artiste("autre@example.com", "Autre");
    const ep = projet(nayan.id);
    const album = projet(nayan.id, {
      titre: "Démos d'hiver",
      type: "album",
      creeLe: PLUS_TARD,
    });
    await depots.projets.ajouter(ep);
    await depots.projets.ajouter(album);
    await depots.projets.ajouter(projet(autre.id));
    expect(await depots.projets.trouverParId(ep.id)).toEqual(ep);
    expect(await depots.projets.trouverParId(ids.generer("projet"))).toBeNull();

    const minuit = await son(nayan.id);
    await depots.projets.remplacerSons(ep.id, [
      { sonId: minuit.id, decision: "retenu", position: 1 },
    ]);
    const modifie = { ...ep, titre: "À l'aube", valideLe: PLUS_TARD };
    await depots.projets.enregistrer(modifie);
    expect(await depots.projets.trouverParId(ep.id)).toEqual(modifie);

    const page = await depots.projets.lister(nayan.id, { tri: "-creeLe" }, PAGE);
    expect(page.total).toBe(2);
    expect(page.elements.map((ligne) => [ligne.projet.titre, ligne.sons])).toEqual([
      ["Démos d'hiver", 0],
      ["À l'aube", 1],
    ]);
    const eps = await depots.projets.lister(nayan.id, { type: "ep", tri: "titre" }, PAGE);
    expect(eps.elements.map((ligne) => ligne.projet.id)).toEqual([ep.id]);
    const parDate = await depots.projets.lister(nayan.id, { tri: "creeLe" }, PAGE);
    expect(parDate.elements[0]?.projet.id).toBe(ep.id);

    await depots.projets.supprimer(ep.id);
    expect(await depots.projets.trouverParId(ep.id)).toBeNull();
    expect(await depots.sons.trouverParId(minuit.id)).not.toBeNull();
  });

  it("remplace la liste, la relit dans l'ordre et suit le son dans ses projets", async () => {
    const nayan = await artiste();
    const [minuit, brume] = [await son(nayan.id), await son(nayan.id)];
    const ep = projet(nayan.id);
    const album = projet(nayan.id, { creeLe: PLUS_TARD });
    await depots.projets.ajouter(ep);
    await depots.projets.ajouter(album);
    await depots.projets.remplacerSons(ep.id, [
      { sonId: minuit.id, decision: "candidat", position: 1 },
      { sonId: brume.id, decision: "retenu", position: 2 },
    ]);
    await depots.projets.remplacerSons(ep.id, [
      { sonId: brume.id, decision: "retenu", position: 1 },
      { sonId: minuit.id, decision: "ecarte", position: 2 },
    ]);
    await depots.projets.remplacerSons(album.id, [
      { sonId: minuit.id, decision: "candidat", position: 1 },
    ]);
    expect(await depots.projets.listerSons(ep.id)).toEqual([
      { sonId: brume.id, decision: "retenu", position: 1 },
      { sonId: minuit.id, decision: "ecarte", position: 2 },
    ]);
    const projets = await depots.projets.projetsDuSon(minuit.id);
    expect(projets.map((p) => [p.projet.id, p.decision])).toEqual([
      [album.id, "candidat"],
      [ep.id, "ecarte"],
    ]);

    const filtres = { projetId: album.id, tri: "-creeLe" } as const;
    const sons = await depots.sons.lister(nayan.id, filtres, PAGE);
    expect(sons.elements.map((ligne) => ligne.son.id)).toEqual([minuit.id]);

    await depots.sons.supprimer(minuit.id);
    expect(await depots.projets.listerSons(album.id)).toEqual([]);
    await depots.projets.remplacerSons(album.id, []);
  });

  it("ne rend, parmi des identifiants, que les sons de l'artiste", async () => {
    const nayan = await artiste();
    const autre = await artiste("autre@example.com", "Autre");
    const mien = await son(nayan.id);
    const sien = await son(autre.id);
    const trouves = await depots.sons.listerParIds(nayan.id, [mien.id, sien.id]);
    expect(trouves.map((s) => s.id)).toEqual([mien.id]);
    expect(await depots.sons.listerParIds(nayan.id, [])).toEqual([]);
    expect(await depots.sons.listerIds(nayan.id)).toEqual([mien.id]);

    const ep = projet(nayan.id);
    await depots.projets.ajouter(ep);
    await depots.projets.ajouter(projet(autre.id));
    expect(await depots.projets.listerIds(nayan.id)).toEqual([ep.id]);
  });

  it("refuse une liste où deux sons occupent la même place", async () => {
    const nayan = await artiste();
    const [minuit, brume] = [await son(nayan.id), await son(nayan.id)];
    const ep = projet(nayan.id);
    await depots.projets.ajouter(ep);
    await expect(
      depots.projets.remplacerSons(ep.id, [
        { sonId: minuit.id, decision: "retenu", position: 1 },
        { sonId: brume.id, decision: "retenu", position: 1 },
      ]),
    ).rejects.toThrow();
    expect(await depots.projets.listerSons(ep.id)).toEqual([]);
  });
});

describe("page publique et profil d'artiste (lignes 23 à 28)", () => {
  it("complète le profil, le retrouve par son adresse, refuse une adresse prise", async () => {
    const nayan = await artiste();
    const autre = await artiste("autre@example.com", "Autre");
    const profil = await depots.artistes.trouverParCompte(nayan.id);
    if (profil === null) throw new Error("Profil absent");
    expect(profil).toMatchObject({ genres: [], liens: [], ville: null, photoCle: null });

    const complet = {
      ...profil,
      slug: "nayan-officiel" as Slug,
      ville: "Toulouse",
      genres: ["rap", "pop"],
      liens: [{ libelle: "Instagram", url: "https://instagram.com/nayan" }],
      photoCle: `artistes/${nayan.id}/photo`,
    };
    await depots.artistes.enregistrer(complet);
    expect(await depots.artistes.trouverParSlug("nayan-officiel" as Slug)).toEqual(complet);
    expect(await depots.artistes.trouverParSlug("nayan" as Slug)).toBeNull();
    await expect(
      depots.artistes.enregistrer({ ...complet, slug: "autre" as Slug }),
    ).rejects.toThrow(AdresseDejaPrise);
    expect((await depots.artistes.trouverParCompte(autre.id))?.slug).toBe("autre");
  });

  it("ne liste que les sons publiés et prêts, puis les projets non privés par sortie", async () => {
    const nayan = await artiste();
    const prive = await son(nayan.id);
    const publie = { ...(await son(nayan.id)), visibilite: "publique" as const, titre: "Brume" };
    await depots.sons.enregistrer(publie);
    const programme = {
      ...(await son(nayan.id)),
      visibilite: "programmee" as const,
      publieLe: PLUS_TARD,
    };
    await depots.sons.enregistrer(programme);

    const avant = await depots.sons.listerPublies(nayan.id, MAINTENANT, "-publieLe", PAGE);
    expect(avant.elements.map((e) => e.son.id)).toEqual([publie.id]);
    expect(avant.elements[0]).toMatchObject({ dureeMs: 192_000, publieLe: MAINTENANT });
    const apres = await depots.sons.listerPublies(nayan.id, PLUS_TARD, "publieLe", PAGE);
    expect(apres.elements.map((e) => e.son.id)).toEqual([publie.id, programme.id]);
    expect(apres.total).toBe(2);
    expect(apres.elements.map((e) => e.son.id)).not.toContain(prive.id);

    const sansDate = projet(nayan.id, { visibilite: "publique", sortiePrevueLe: null });
    const bientot = projet(nayan.id, { visibilite: "publique", sortiePrevueLe: "2027-03-27" });
    const passe = projet(nayan.id, { visibilite: "programmee", sortiePrevueLe: "2026-01-01" });
    await depots.projets.ajouter(sansDate);
    await depots.projets.ajouter(bientot);
    await depots.projets.ajouter(passe);
    await depots.projets.ajouter(projet(nayan.id, { sortiePrevueLe: "2027-01-01" }));
    const tous = await depots.projets.listerPublics(nayan.id, null, PAGE);
    expect(tous.elements.map((p) => p.id)).toEqual([passe.id, bientot.id, sansDate.id]);
    const aVenir = await depots.projets.listerPublics(nayan.id, "2026-12-11", PAGE);
    expect(aVenir.elements.map((p) => p.id)).toEqual([bientot.id]);
    expect(aVenir.total).toBe(1);
  });
});

describe("dépôt des statistiques", () => {
  it("rend les écoutes d'une période avec leurs passages, dans l'ordre", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const lien = await partage(nayan.id, minuit);
    const lea = await invite(lien.id);
    await depots.invites.enregistrer({ ...lea, anonyme: true });
    const ecoute = {
      id: ids.generer("ecoute"),
      sonId: minuit.id,
      versionId: minuit.versionPrincipaleId,
      partageId: lien.id,
      compteId: null,
      inviteId: lea.id,
      positionMs: 0,
      segmentSuivant: 1,
      ouverteLe: MAINTENANT,
    };
    await depots.ecoutes.ajouter(ecoute);
    await depots.ecoutes.ajouter({ ...ecoute, id: ids.generer("ecoute"), ouverteLe: PLUS_TARD });
    for (const numero of [2, 1]) {
      await depots.segments.ajouterSiNouveau({
        ecouteId: ecoute.id,
        numero,
        versionId: minuit.versionPrincipaleId,
        passages: [{ debutMs: (numero - 1) * 10_000, finMs: numero * 10_000 }],
        positionMs: numero * 10_000,
        recuLe: MAINTENANT,
      });
    }

    const toutes = await depots.statistiques.ecoutes([minuit.id], { depuis: null, jusqua: null });
    expect(toutes).toHaveLength(2);
    expect(toutes[0]).toEqual({
      sonId: minuit.id,
      auditeur: lea.id,
      anonyme: true,
      passages: [
        { versionId: minuit.versionPrincipaleId, debutMs: 0, finMs: 10_000 },
        { versionId: minuit.versionPrincipaleId, debutMs: 10_000, finMs: 20_000 },
      ],
    });
    expect(toutes[1]?.passages).toEqual([]);
    const periode = { depuis: new Date("2026-12-15T00:00:00Z"), jusqua: PLUS_TARD };
    expect(await depots.statistiques.ecoutes([minuit.id], periode)).toHaveLength(1);
    const avant = { depuis: null, jusqua: new Date("2026-12-01T00:00:00Z") };
    expect(await depots.statistiques.ecoutes([minuit.id], avant)).toEqual([]);
    expect(await depots.statistiques.ecoutes([], periode)).toEqual([]);
  });

  it("compte les votes par son (versions et extraits) et par version", async () => {
    const nayan = await artiste();
    const minuit = await son(nayan.id);
    const brume = await son(nayan.id);
    const lien = await partage(nayan.id, minuit);
    const question = sondage(nayan.id, minuit);
    await depots.sondages.ajouter(question);
    const [mix, extrait] = question.options;
    for (const [option, auteur] of [
      [mix, await invite(lien.id)],
      [extrait, await invite(lien.id)],
      [mix, await invite(lien.id)],
    ] as const) {
      await depots.votes.ajouter({
        sondageId: question.id,
        optionId: option?.id ?? ids.generer("option"),
        compteId: null,
        inviteId: auteur.id,
        voteLe: MAINTENANT,
      });
    }
    const parSon = await depots.statistiques.votesParSon([minuit.id, brume.id]);
    expect([...parSon]).toEqual([[minuit.id, 3]]);
    expect(await depots.statistiques.votesParSon([])).toEqual(new Map());
    const parVersion = await depots.statistiques.votesParVersion(minuit.id);
    expect([...parVersion]).toEqual([[minuit.versionPrincipaleId, 2]]);
  });
});
