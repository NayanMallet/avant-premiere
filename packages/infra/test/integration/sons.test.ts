import { AdresseDejaPrise } from "@avant-premiere/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { depotsDrizzle, UniteDeTravailDrizzle } from "../../src/depots/unite-de-travail.js";

import { demarrerBase } from "./base-de-test.js";

import type { BaseDeTest } from "./base-de-test.js";
import type {
  Compte,
  Depots,
  Email,
  IdCompte,
  IdSon,
  IdVersion,
  Prenom,
  Slug,
  Son,
  Version,
} from "@avant-premiere/core";

let base: BaseDeTest;
let depots: Depots;
const MAINTENANT = new Date("2026-12-11T09:00:00.000Z");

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

let compteur = 0;
function id(prefixe: string): string {
  compteur += 1;
  return `${prefixe}_${String(compteur).padStart(26, "0")}`;
}

async function artiste(email = "nayan@example.com"): Promise<Compte> {
  const compte: Compte = {
    id: id("u") as IdCompte,
    email: email as Email,
    prenom: "Nayan" as Prenom,
    role: "artiste",
    langue: "fr",
    motDePasseHache: "hache",
    creeLe: MAINTENANT,
    suppressionPrevueLe: null,
  };
  await depots.comptes.ajouter(compte);
  return compte;
}

function son(artisteId: IdCompte, surcharges: Partial<Son> = {}): Son {
  return {
    id: id("so") as IdSon,
    artisteId,
    titre: "Minuit sur la Garonne",
    visibilite: "privee",
    publieLe: null,
    slug: null,
    genre: "rap",
    tags: ["toulouse", "nuit_blanche"],
    description: null,
    artistes: ["Nayan", "Chloé"],
    sections: [{ libelle: "Intro", debutMs: 0 }],
    commentairesAutorises: true,
    votesAutorises: true,
    telechargementAutorise: false,
    tempo: 92,
    tonalite: "la mineur",
    enregistreLe: "2026-11-02",
    credits: null,
    paroles: null,
    pochetteCle: null,
    versionPrincipaleId: id("v") as IdVersion,
    creeLe: MAINTENANT,
    ...surcharges,
  };
}

function version(s: Son, surcharges: Partial<Version> = {}): Version {
  return {
    id: s.versionPrincipaleId,
    sonId: s.id,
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
    ...surcharges,
  };
}

async function creer(artisteId: IdCompte, surcharges: Partial<Son> = {}, v: Partial<Version> = {}) {
  const nouveau = son(artisteId, surcharges);
  await new UniteDeTravailDrizzle(base.connexion.base).executer(async (transaction) => {
    await transaction.sons.ajouter(nouveau);
    await transaction.versions.ajouter(version(nouveau, v));
  });
  return nouveau;
}

describe("profils d'artistes", () => {
  it("prend la première adresse libre, sans interrompre la transaction", async () => {
    const nayan = await artiste();
    const chloe = await artiste("chloe@example.com");
    const candidates = ["nayan", "nayan-0001"] as Slug[];

    await new UniteDeTravailDrizzle(base.connexion.base).executer(async (transaction) => {
      await transaction.artistes.ajouterAvecAdresseLibre(
        { compteId: nayan.id, nomScene: "Nayan", creeLe: MAINTENANT },
        candidates,
      );
      const second = await transaction.artistes.ajouterAvecAdresseLibre(
        { compteId: chloe.id, nomScene: "Nayan", creeLe: MAINTENANT },
        candidates,
      );
      expect(second.slug).toBe("nayan-0001");
    });
    expect((await depots.artistes.trouverParCompte(chloe.id))?.slug).toBe("nayan-0001");
  });

  it("échoue si aucune adresse n'est libre", async () => {
    const nayan = await artiste();
    const chloe = await artiste("chloe@example.com");
    const profil = { nomScene: "Nayan", creeLe: MAINTENANT };
    await depots.artistes.ajouterAvecAdresseLibre({ ...profil, compteId: nayan.id }, [
      "nayan" as Slug,
    ]);
    await expect(
      depots.artistes.ajouterAvecAdresseLibre({ ...profil, compteId: chloe.id }, ["nayan" as Slug]),
    ).rejects.toThrow();
  });
});

describe("dépôt des sons et des versions", () => {
  it("relit un son tel qu'il a été écrit (tableaux, JSON, date seule)", async () => {
    const nayan = await artiste();
    const cree = await creer(nayan.id);
    expect(await depots.sons.trouverParId(cree.id)).toEqual(cree);
    expect(await depots.versions.listerDuSon(cree.id)).toHaveLength(1);
  });

  it("garantit par la base qu'une adresse n'est prise qu'une fois par artiste", async () => {
    const nayan = await artiste();
    const premier = await creer(nayan.id, { visibilite: "publique" });
    const second = await creer(nayan.id, { visibilite: "publique" });
    await depots.sons.enregistrer({ ...premier, slug: "brume" as Slug });
    await expect(depots.sons.enregistrer({ ...second, slug: "brume" as Slug })).rejects.toThrow(
      AdresseDejaPrise,
    );
  });

  it("refuse en base une adresse sur un son privé", async () => {
    const nayan = await artiste();
    const prive = await creer(nayan.id);
    await expect(depots.sons.enregistrer({ ...prive, slug: "brume" as Slug })).rejects.toThrow();
  });

  it("liste les sons d'un artiste seulement, avec le statut de leur principale", async () => {
    const nayan = await artiste();
    const chloe = await artiste("chloe@example.com");
    const brume = await creer(nayan.id, { titre: "Brume", creeLe: new Date("2026-12-01") });
    await depots.versions.ajouter(version(brume, { id: id("v") as IdVersion, position: 1 }));
    await creer(
      nayan.id,
      { titre: "Pont neuf", tags: [] },
      { statut: "en_traitement", dureeMs: null },
    );
    await creer(chloe.id, { titre: "Ailleurs" });

    const page = await depots.sons.lister(nayan.id, { tri: "titre" }, { page: 1, limit: 20 });

    expect(page.total).toBe(2);
    expect(page.elements.map((e) => [e.son.titre, e.statut, e.dureeMs, e.versions])).toEqual([
      ["Brume", "pret", 192_000, 2],
      ["Pont neuf", "en_traitement", null, 1],
    ]);
  });

  it("filtre par statut, visibilité et recherche (titre ou tag), et pagine", async () => {
    const nayan = await artiste();
    await creer(nayan.id, { titre: "Brume", creeLe: new Date("2026-12-01") });
    await creer(nayan.id, { titre: "100% nuit", tags: ["pluie"], creeLe: new Date("2026-12-02") });
    await creer(
      nayan.id,
      { titre: "Pont neuf", visibilite: "publique", tags: [], creeLe: new Date("2026-12-03") },
      { statut: "echec" },
    );

    const lister = (filtres: object, page = { page: 1, limit: 20 }) =>
      depots.sons.lister(nayan.id, { tri: "-creeLe", ...filtres }, page);

    expect((await lister({ statut: "echec" })).elements.map((e) => e.son.titre)).toEqual([
      "Pont neuf",
    ]);
    expect((await lister({ visibilite: "privee" })).total).toBe(2);
    expect((await lister({ recherche: "PLUIE" })).elements.map((e) => e.son.titre)).toEqual([
      "100% nuit",
    ]);
    expect((await lister({ recherche: "%" })).elements.map((e) => e.son.titre)).toEqual([
      "100% nuit",
    ]);
    expect((await lister({ recherche: "nuit_" })).total).toBe(1);
    expect((await lister({ projetId: "p_00000000000000000000000001" })).total).toBe(0);
    const page2 = await lister({ tri: "creeLe" }, { page: 2, limit: 2 });
    expect(page2).toMatchObject({ total: 3, elements: [{ son: { titre: "Pont neuf" } }] });
    expect((await lister({ tri: "-ecoutes" })).elements[0]?.son.titre).toBe("Pont neuf");
  });

  it("met à jour, ordonne et supprime les versions ; la suppression du son les emporte", async () => {
    const nayan = await artiste();
    const cree = await creer(nayan.id);
    const mix2 = version(cree, { id: id("v") as IdVersion, libelle: "Mix 2", position: 1 });
    await depots.versions.ajouter(mix2);
    await depots.versions.enregistrer({
      ...mix2,
      position: -1,
      statut: "echec",
      messageEchec: "x",
    });

    const versions = await depots.versions.listerDuSon(cree.id);
    expect(versions.map((v) => v.libelle)).toEqual(["Mix 2", "Mix 1"]);
    expect(await depots.versions.trouverParId(mix2.id)).toMatchObject({ statut: "echec" });

    await depots.versions.supprimer(mix2.id);
    expect(await depots.versions.trouverParId(mix2.id)).toBeNull();
    await depots.sons.supprimer(cree.id);
    expect(await depots.sons.trouverParId(cree.id)).toBeNull();
    expect(await depots.versions.listerDuSon(cree.id)).toEqual([]);
  });
});
