import { describe, expect, it } from "vitest";

import { SonPasPret, ValeursInvalides } from "../erreurs.js";

import {
  appliquerModifications,
  REGLAGES_PAR_DEFAUT,
  verifierInfos,
  verifierPublication,
} from "./son.js";

import type { Slug } from "../valeurs/slug.js";
import type { InfosSon, Son } from "./son.js";

const INFOS: InfosSon = {
  titre: "Brume",
  visibilite: "privee",
  publieLe: null,
  slug: null,
  genre: null,
  tags: [],
  description: null,
  artistes: [],
  sections: [],
  ...REGLAGES_PAR_DEFAUT,
  tempo: null,
  tonalite: null,
  enregistreLe: null,
  credits: null,
  paroles: null,
};

describe("infos d'un son", () => {
  it("coupe le téléchargement par défaut (protection par défaut)", () => {
    expect(REGLAGES_PAR_DEFAUT.telechargementAutorise).toBe(false);
  });

  it("exige une date de publication pour un son programmé", () => {
    expect(() => {
      verifierInfos({ ...INFOS, visibilite: "programmee" }, null);
    }).toThrow(ValeursInvalides);
  });

  it("refuse une adresse de page pour un son privé", () => {
    expect(() => {
      verifierInfos({ ...INFOS, slug: "brume" as Slug }, null);
    }).toThrow(ValeursInvalides);
  });

  it("accepte une adresse pour un son public", () => {
    expect(() => {
      verifierInfos({ ...INFOS, visibilite: "publique", slug: "brume" as Slug }, null);
    }).not.toThrow();
  });

  it("refuse une section qui commence après la fin du son", () => {
    const sections = [
      { libelle: "Intro", debutMs: 0 },
      { libelle: "Outro", debutMs: 200_000 },
    ];
    try {
      verifierInfos({ ...INFOS, sections }, 192_000);
      expect.unreachable();
    } catch (erreur) {
      expect(erreur).toBeInstanceOf(ValeursInvalides);
      expect((erreur as ValeursInvalides).erreurs[0]?.pointeur).toBe("/sections/1/debutMs");
    }
  });

  it("ne vérifie pas les sections tant que la durée est inconnue", () => {
    expect(() => {
      verifierInfos({ ...INFOS, sections: [{ libelle: "Outro", debutMs: 999_999 }] }, null);
    }).not.toThrow();
  });
});

describe("publication (ligne 32, son-pas-pret)", () => {
  it("refuse de rendre public un son encore en traitement", () => {
    expect(() => {
      verifierPublication("privee", "publique", "en_traitement");
    }).toThrow(SonPasPret);
  });

  it("accepte de rendre public un son prêt", () => {
    expect(() => {
      verifierPublication("privee", "programmee", "pret");
    }).not.toThrow();
  });

  it("laisse un son déjà public le rester", () => {
    expect(() => {
      verifierPublication("publique", "publique", "en_traitement");
    }).not.toThrow();
  });

  it("retire l'adresse d'un son qui redevient privé", () => {
    const son = { ...INFOS, visibilite: "publique", slug: "brume" } as Son;
    expect(appliquerModifications(son, { visibilite: "privee" }).slug).toBeNull();
    expect(appliquerModifications(son, { titre: "Brume II" }).slug).toBe("brume");
  });
});
