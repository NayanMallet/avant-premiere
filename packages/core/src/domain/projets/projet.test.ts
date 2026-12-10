import { describe, expect, it } from "vitest";

import { AucunSonRetenu, ProjetDejaValide, ProjetValide, ValeursInvalides } from "../erreurs.js";

import {
  exigerDeverrouille,
  ordonnerListe,
  tracklist,
  verifierInfosProjet,
  verifierValidation,
} from "./projet.js";

import type { IdSon } from "../valeurs/identifiants.js";
import type { Projet, SonDuProjet } from "./projet.js";

const PROJET: Projet = {
  id: "p_1",
  artisteId: "u_1",
  titre: "Avant l'aube",
  type: "ep",
  sortiePrevueLe: null,
  genre: null,
  description: null,
  visibilite: "privee",
  placesVisees: 4,
  pochetteCle: null,
  valideLe: null,
  creeLe: new Date("2026-12-10T10:00:00Z"),
};

const son = (n: number): IdSon => `so_${String(n)}`;

describe("projet", () => {
  it("la tracklist garde les sons retenus, dans l'ordre du projet", () => {
    const sons: SonDuProjet[] = [
      { sonId: son(3), decision: "retenu", position: 3 },
      { sonId: son(1), decision: "retenu", position: 1 },
      { sonId: son(2), decision: "ecarte", position: 2 },
      { sonId: son(4), decision: "candidat", position: 4 },
    ];
    expect(tracklist(sons)).toEqual([son(1), son(3)]);
  });

  it("R8 : une tracklist validée refuse toute modification", () => {
    expect(() => {
      exigerDeverrouille({ ...PROJET, valideLe: new Date() });
    }).toThrow(ProjetValide);
    expect(() => {
      exigerDeverrouille(PROJET);
    }).not.toThrow();
  });

  it("ligne 53 : on ne valide pas deux fois, ni une tracklist vide", () => {
    const retenu: SonDuProjet = { sonId: son(1), decision: "retenu", position: 1 };
    expect(() => {
      verifierValidation({ ...PROJET, valideLe: new Date() }, [retenu]);
    }).toThrow(ProjetDejaValide);
    expect(() => {
      verifierValidation(PROJET, [{ ...retenu, decision: "candidat" }]);
    }).toThrow(AucunSonRetenu);
    expect(() => {
      verifierValidation(PROJET, [retenu]);
    }).not.toThrow();
  });

  it("ligne 50 : la liste reçue fixe les positions à partir de 1", () => {
    expect(
      ordonnerListe([
        { sonId: son(2), decision: "retenu" },
        { sonId: son(1), decision: "candidat" },
      ]),
    ).toEqual([
      { sonId: son(2), decision: "retenu", position: 1 },
      { sonId: son(1), decision: "candidat", position: 2 },
    ]);
  });

  it("ligne 50 : un son n'apparaît qu'une fois", () => {
    expect(() =>
      ordonnerListe([
        { sonId: son(1), decision: "retenu" },
        { sonId: son(1), decision: "ecarte" },
      ]),
    ).toThrow(ValeursInvalides);
  });

  it("ligne 50 : la tracklist tient en 40 sons", () => {
    const entrees = Array.from({ length: 41 }, (_, i) => ({
      sonId: son(i),
      decision: "retenu" as const,
    }));
    expect(() => ordonnerListe(entrees)).toThrow(ValeursInvalides);
    expect(ordonnerListe(entrees.slice(0, 40))).toHaveLength(40);
  });

  it("un projet programmé a une date de sortie", () => {
    expect(() => {
      verifierInfosProjet({ ...PROJET, visibilite: "programmee" });
    }).toThrow(ValeursInvalides);
    expect(() => {
      verifierInfosProjet({ ...PROJET, visibilite: "programmee", sortiePrevueLe: "2027-03-27" });
    }).not.toThrow();
  });
});
