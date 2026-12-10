import { describe, expect, it } from "vitest";

import {
  compterAuditeurs,
  couverture,
  estComplete,
  lecturesParTranche,
  pic,
  reecoutesDe,
  retention,
  tauxEcouteComplete,
} from "./calculs.js";
import { classer, resumer, resumerProjet } from "./resume.js";

import type { IdSon, IdVersion } from "../valeurs/identifiants.js";
import type { EcouteObservee } from "./calculs.js";

const V1 = "v_1" as IdVersion;
const SON = "so_1" as IdSon;

function ecoute(
  auditeur: string,
  passages: readonly [number, number][],
  anonyme = false,
): EcouteObservee {
  return {
    sonId: SON,
    auditeur,
    anonyme,
    passages: passages.map(([debutMs, finMs]) => ({ versionId: V1, debutMs, finMs })),
  };
}

describe("calculs des statistiques", () => {
  it("la couverture ne compte pas deux fois un passage rejoué", () => {
    expect(
      couverture([
        { debutMs: 0, finMs: 10_000 },
        { debutMs: 5000, finMs: 15_000 },
        { debutMs: 20_000, finMs: 20_000 },
      ]),
    ).toBe(15_000);
  });

  it("une écoute est complète à partir de 90 % du son", () => {
    expect(estComplete(ecoute("a", [[0, 90_000]]), 100_000)).toBe(true);
    expect(estComplete(ecoute("a", [[0, 89_999]]), 100_000)).toBe(false);
    expect(estComplete(ecoute("a", [[0, 1]]), 0)).toBe(false);
  });

  it("un passage rejoué compte s'il recouvre au moins une seconde déjà entendue", () => {
    const passages = [
      { debutMs: 0, finMs: 30_000 },
      { debutMs: 20_000, finMs: 40_000 },
      { debutMs: 39_500, finMs: 50_000 },
      { debutMs: 10_000, finMs: 12_000 },
    ];
    expect(reecoutesDe(passages)).toBe(2);
  });

  it("le taux d'écoute complète ignore les écoutes sans lecture", () => {
    const ecoutes = [ecoute("a", [[0, 100_000]]), ecoute("b", [[0, 10_000]]), ecoute("c", [])];
    expect(tauxEcouteComplete(ecoutes, 100_000)).toBe(0.5);
    expect(tauxEcouteComplete([ecoute("c", [])], 100_000)).toBeNull();
  });

  it("une personne compte une fois, anonyme si elle l'a été", () => {
    expect(compterAuditeurs([ecoute("a", []), ecoute("a", [], true), ecoute("b", [])])).toEqual({
      auditeurs: 2,
      anonymes: 1,
    });
  });

  it("la carte de chaleur compte les lectures de chaque seconde", () => {
    expect(
      lecturesParTranche(
        [
          ecoute("a", [
            [0, 3000],
            [1000, 2000],
          ]),
          ecoute("b", [[2500, 4000]]),
        ],
        4000,
      ),
    ).toEqual([1, 2, 2, 1]);
  });

  it("la rétention donne la part des écoutes encore là à chaque instant", () => {
    expect(retention([ecoute("a", [[0, 4000]]), ecoute("b", [[0, 2000]])], 4000)).toEqual([
      { positionMs: 0, part: 1 },
      { positionMs: 1000, part: 1 },
      { positionMs: 2000, part: 0.5 },
      { positionMs: 3000, part: 0.5 },
    ]);
    expect(retention([], 4000)).toEqual([]);
  });

  it("la rétention tient en 1000 points pour un long son", () => {
    const points = retention([ecoute("a", [[0, 2_500_000]])], 2_500_000);
    expect(points.length).toBeLessThanOrEqual(1000);
    expect(points[1]?.positionMs).toBe(3000);
  });

  it("le pic est la fenêtre de 15 s la plus jouée", () => {
    const lectures = Array.from({ length: 60 }, (_, i) => (i >= 30 && i < 45 ? 4 : 1));
    expect(pic(lectures, 60_000)).toEqual({ debutMs: 30_000, finMs: 45_000, lectures: 4 });
    expect(pic([0, 0, 0], 3000)).toBeNull();
    expect(pic([2, 2], 1500)).toEqual({ debutMs: 0, finMs: 1500, lectures: 2 });
  });
});

describe("résumés et classement", () => {
  const cinq = ["a", "b", "c", "d", "e"].map((qui) => ecoute(qui, [[0, 100_000]]));

  it("R21 : sous 5 auditeurs, pas assez de données pour conclure", () => {
    expect(resumer(cinq.slice(0, 4), 100_000, 0).assezDeDonnees).toBe(false);
    expect(resumer(cinq, 100_000, 3)).toMatchObject({
      ecoutes: 5,
      auditeurs: 5,
      tauxEcouteComplete: 1,
      retentionMoyenne: 1,
      dureeMoyenneEcouteMs: 100_000,
      votes: 3,
      assezDeDonnees: true,
    });
  });

  it("un son jamais joué n'a ni taux ni rétention", () => {
    expect(resumer([], 100_000, 0)).toMatchObject({
      tauxEcouteComplete: null,
      retentionMoyenne: null,
      dureeMoyenneEcouteMs: null,
    });
  });

  it("le projet pondère l'écoute complète par les écoutes de chaque son", () => {
    const sonA = [ecoute("a", [[0, 100_000]]), ecoute("b", [[0, 100_000]])];
    const sonB = [ecoute("a", [[0, 10_000]])];
    const projet = resumerProjet([
      { ecoutes: sonA, resume: resumer(sonA, 100_000, 2) },
      { ecoutes: sonB, resume: resumer(sonB, 100_000, 1) },
    ]);
    expect(projet).toEqual({
      ecoutes: 3,
      auditeurs: 2,
      auditeursAnonymes: 0,
      tauxEcouteComplete: 0.667,
      votes: 3,
    });
    expect(resumerProjet([]).tauxEcouteComplete).toBeNull();
  });

  it("le classement range par critère, à égalité dans l'ordre du projet", () => {
    const fort = resumer(cinq, 100_000, 10);
    const faible = resumer([ecoute("a", [[0, 50_000]])], 100_000, 5);
    const sons = [
      { sonId: "so_faible" as IdSon, resume: faible },
      { sonId: "so_fort" as IdSon, resume: fort },
      { sonId: "so_egal" as IdSon, resume: fort },
    ];
    const votes = classer(sons, "votes");
    expect(votes.map((entree) => [entree.rang, entree.sonId, entree.score])).toEqual([
      [1, "so_fort", 100],
      [2, "so_egal", 100],
      [3, "so_faible", 50],
    ]);
    expect(classer(sons, "retention")[2]).toMatchObject({ sonId: "so_faible", score: 50 });
    expect(classer(sons, "reecoutes")[0]?.score).toBe(0);
    expect(classer(sons, "global")[2]).toMatchObject({ sonId: "so_faible", score: 33 });
  });
});
