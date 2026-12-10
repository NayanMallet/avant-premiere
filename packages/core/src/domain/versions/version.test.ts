import { describe, expect, it } from "vitest";

import {
  AudioDejaEcoute,
  DerniereVersion,
  DureeIncompatible,
  ValeursInvalides,
  VersionPrincipale,
} from "../erreurs.js";

import {
  audioRecu,
  conversionTerminee,
  dureeDeReference,
  formeOndeCalculee,
  ordonnerVersions,
  traitementEchoue,
  trierVersions,
  verifierDureeCompatible,
  verifierNombreDeVersions,
  verifierRemplacable,
  verifierSuppression,
  VERSIONS_MAX_PAR_SON,
} from "./version.js";

import type { IdVersion } from "../valeurs/identifiants.js";
import type { Version } from "./version.js";

const PRINCIPALE = "v_00000000000000000000000001" as IdVersion;
const SECONDE = "v_00000000000000000000000002" as IdVersion;
const TROISIEME = "v_00000000000000000000000003" as IdVersion;

function version(surcharges: Partial<Version> = {}): Version {
  return {
    id: PRINCIPALE,
    sonId: "so_00000000000000000000000001",
    libelle: "Mix 1",
    position: 0,
    statut: "attente_audio",
    dureeMs: null,
    cleOriginal: null,
    cleEcoute: null,
    cleFormeOnde: null,
    messageEchec: null,
    ecouteeLe: null,
    ajouteeLe: new Date("2026-12-11T09:00:00.000Z"),
    ...surcharges,
  };
}

describe("R5 — versions de même durée, à une seconde près", () => {
  it("R5 — accepte un écart d'une seconde exactement", () => {
    expect(() => {
      verifierDureeCompatible(193_000, 192_000);
    }).not.toThrow();
  });

  it("R5 — refuse un écart de plus d'une seconde (3:15 contre 3:12)", () => {
    expect(() => {
      verifierDureeCompatible(195_000, 192_000);
    }).toThrow(DureeIncompatible);
  });

  it("R5 — le message cite les deux durées", () => {
    expect(() => {
      verifierDureeCompatible(195_000, 192_000);
    }).toThrow(/3:15.*3:12/u);
  });

  it("R5 — sans référence, toute durée passe (première version)", () => {
    expect(() => {
      verifierDureeCompatible(195_000, null);
    }).not.toThrow();
  });

  it("prend la principale pour référence", () => {
    const versions = [version({ dureeMs: 192_000 }), version({ id: SECONDE, dureeMs: 192_400 })];
    expect(dureeDeReference(TROISIEME, PRINCIPALE, versions)).toBe(192_000);
  });

  it("prend une autre version mesurée quand on remplace la principale", () => {
    const versions = [version({ dureeMs: 192_000 }), version({ id: SECONDE, dureeMs: 192_400 })];
    expect(dureeDeReference(PRINCIPALE, PRINCIPALE, versions)).toBe(192_400);
  });

  it("n'a pas de référence quand aucune autre version n'est mesurée", () => {
    expect(dureeDeReference(PRINCIPALE, PRINCIPALE, [version({ dureeMs: 192_000 })])).toBeNull();
    expect(dureeDeReference(SECONDE, PRINCIPALE, [version()])).toBeNull();
  });
});

describe("R7 — pas de remplacement d'un fichier déjà écouté", () => {
  it("R7 — refuse de remplacer le fichier d'une version écoutée", () => {
    expect(() => {
      verifierRemplacable(version({ ecouteeLe: new Date() }));
    }).toThrow(AudioDejaEcoute);
  });

  it("R7 — accepte tant que personne n'a écouté", () => {
    expect(() => {
      verifierRemplacable(version({ statut: "pret", dureeMs: 192_000 }));
    }).not.toThrow();
  });
});

describe("cycle de traitement d'une version", () => {
  it("attente_audio → en_traitement : durée lue, anciennes copies oubliées", () => {
    const recue = audioRecu(version({ cleEcoute: "ancienne", messageEchec: "x" }), 192_000);
    expect(recue).toMatchObject({
      statut: "en_traitement",
      dureeMs: 192_000,
      cleOriginal:
        "sons/so_00000000000000000000000001/versions/v_00000000000000000000000001/original",
      cleEcoute: null,
      cleFormeOnde: null,
      messageEchec: null,
    });
  });

  it("en_traitement → pret quand la copie d'écoute existe", () => {
    const prete = conversionTerminee(version({ statut: "en_traitement" }));
    expect(prete.statut).toBe("pret");
    expect(prete.cleEcoute).toMatch(/ecoute\.m4a$/u);
  });

  it("garde la clé de la forme d'onde une fois calculée", () => {
    expect(formeOndeCalculee(version()).cleFormeOnde).toMatch(/forme-onde\.json$/u);
  });

  it("en_traitement → echec, avec un message", () => {
    expect(traitementEchoue(version(), "illisible")).toMatchObject({
      statut: "echec",
      messageEchec: "illisible",
    });
  });
});

describe("suppression d'une version (ligne 41)", () => {
  it("refuse de supprimer la dernière version", () => {
    expect(() => {
      verifierSuppression(version(), PRINCIPALE, 1);
    }).toThrow(DerniereVersion);
  });

  it("refuse de supprimer la principale", () => {
    expect(() => {
      verifierSuppression(version(), PRINCIPALE, 2);
    }).toThrow(VersionPrincipale);
  });

  it("accepte une autre version", () => {
    expect(() => {
      verifierSuppression(version({ id: SECONDE }), PRINCIPALE, 2);
    }).not.toThrow();
  });
});

describe("ordre des versions (ligne 42)", () => {
  const versions = [
    version({ position: 0 }),
    version({ id: SECONDE, position: 1 }),
    version({ id: TROISIEME, position: 2 }),
  ];

  it("renumérote dans l'ordre demandé", () => {
    const ordonnees = ordonnerVersions(versions, [TROISIEME, PRINCIPALE, SECONDE]);
    expect(ordonnees.map((v) => [v.id, v.position])).toEqual([
      [TROISIEME, 0],
      [PRINCIPALE, 1],
      [SECONDE, 2],
    ]);
  });

  it("refuse une liste incomplète", () => {
    expect(() => ordonnerVersions(versions, [PRINCIPALE, SECONDE])).toThrow(ValeursInvalides);
  });

  it("refuse une version d'un autre son", () => {
    const autre = "v_00000000000000000000000009" as IdVersion;
    expect(() => ordonnerVersions(versions, [PRINCIPALE, SECONDE, autre])).toThrow(
      ValeursInvalides,
    );
  });

  it("refuse un doublon", () => {
    expect(() => ordonnerVersions(versions, [PRINCIPALE, SECONDE, SECONDE])).toThrow(
      ValeursInvalides,
    );
  });

  it("liste toujours la principale en tête", () => {
    const triees = trierVersions(
      [version({ id: SECONDE, position: 0 }), version({ position: 1 })],
      PRINCIPALE,
    );
    expect(triees.map((v) => v.id)).toEqual([PRINCIPALE, SECONDE]);
    const autres = trierVersions(
      [
        version({ position: 0 }),
        version({ id: TROISIEME, position: 2 }),
        version({ id: SECONDE, position: 1 }),
      ],
      PRINCIPALE,
    );
    expect(autres.map((v) => v.id)).toEqual([PRINCIPALE, SECONDE, TROISIEME]);
  });

  it("borne un son à 20 versions", () => {
    expect(() => {
      verifierNombreDeVersions(VERSIONS_MAX_PAR_SON);
    }).toThrow(ValeursInvalides);
    expect(() => {
      verifierNombreDeVersions(VERSIONS_MAX_PAR_SON - 1);
    }).not.toThrow();
  });
});
