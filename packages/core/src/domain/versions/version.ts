import {
  AudioDejaEcoute,
  DerniereVersion,
  DureeIncompatible,
  ValeursInvalides,
  VersionPrincipale,
} from "../erreurs.js";

import type { IdSon, IdVersion } from "../valeurs/identifiants.js";

export const STATUTS_TRAITEMENT = ["attente_audio", "en_traitement", "pret", "echec"] as const;
/** attente_audio → en_traitement → pret (ou echec). */
export type StatutTraitement = (typeof STATUTS_TRAITEMENT)[number];

/** R5 : écart toléré entre les durées des versions d'un son. */
export const TOLERANCE_DUREE_MS = 1000;
/** Contrat (schémas Son et ListeVersions) : 20 versions au plus par son. */
export const VERSIONS_MAX_PAR_SON = 20;

export interface Version {
  readonly id: IdVersion;
  readonly sonId: IdSon;
  readonly libelle: string;
  /** Rang choisi par l'artiste (ligne 42) ; la principale est toujours listée en tête. */
  readonly position: number;
  readonly statut: StatutTraitement;
  readonly dureeMs: number | null;
  /** Fichier reçu, tel quel : jamais modifié (pas de normalisation du mix). */
  readonly cleOriginal: string | null;
  /** Copie d'écoute AAC (M4A), produite par le worker. */
  readonly cleEcoute: string | null;
  /** Forme d'onde (JSON au format audiowaveform), produite par le worker. */
  readonly cleFormeOnde: string | null;
  readonly messageEchec: string | null;
  /** Première écoute (jalon M3) : à partir d'elle, le fichier ne change plus (R7). */
  readonly ecouteeLe: Date | null;
  readonly ajouteeLe: Date;
}

/** Clés du stockage objet : rangées par son, pour tout supprimer d'un coup. */
export const clesStockage = {
  dossierSon: (sonId: IdSon): string => `sons/${sonId}/`,
  original: (version: Pick<Version, "id" | "sonId">): string =>
    `sons/${version.sonId}/versions/${version.id}/original`,
  ecoute: (version: Pick<Version, "id" | "sonId">): string =>
    `sons/${version.sonId}/versions/${version.id}/ecoute.m4a`,
  formeOnde: (version: Pick<Version, "id" | "sonId">): string =>
    `sons/${version.sonId}/versions/${version.id}/forme-onde.json`,
  pochette: (sonId: IdSon): string => `sons/${sonId}/pochette`,
} as const;

/**
 * R5 — la durée d'une nouvelle version doit égaler celle de la référence
 * (la principale), à une seconde près. Sans référence connue, tout passe.
 */
export function verifierDureeCompatible(dureeMs: number, referenceMs: number | null): void {
  if (referenceMs === null) return;
  if (Math.abs(dureeMs - referenceMs) > TOLERANCE_DUREE_MS) {
    throw new DureeIncompatible(dureeMs, referenceMs);
  }
}

/**
 * La durée de référence pour R5 : celle de la principale, ou, si c'est la
 * principale qu'on remplace, celle d'une autre version déjà mesurée.
 */
export function dureeDeReference(
  versionVisee: IdVersion,
  principaleId: IdVersion,
  versions: readonly Version[],
): number | null {
  const autres = versions.filter((version) => version.id !== versionVisee);
  const principale = autres.find((version) => version.id === principaleId);
  if (principale !== undefined && principale.dureeMs !== null) return principale.dureeMs;
  return autres.find((version) => version.dureeMs !== null)?.dureeMs ?? null;
}

/** R7 — le fichier d'une version déjà écoutée ne se remplace pas : les stats en dépendent. */
export function verifierRemplacable(version: Version): void {
  if (version.ecouteeLe !== null) throw new AudioDejaEcoute();
}

/** Fichier reçu et mesuré : la conversion part en arrière-plan. */
export function audioRecu(version: Version, dureeMs: number): Version {
  return {
    ...version,
    statut: "en_traitement",
    dureeMs,
    cleOriginal: clesStockage.original(version),
    cleEcoute: null,
    cleFormeOnde: null,
    messageEchec: null,
  };
}

/** La copie d'écoute existe : la version se joue (la forme d'onde peut suivre). */
export function conversionTerminee(version: Version): Version {
  return { ...version, statut: "pret", cleEcoute: clesStockage.ecoute(version) };
}

export function formeOndeCalculee(version: Version): Version {
  return { ...version, cleFormeOnde: clesStockage.formeOnde(version) };
}

export function traitementEchoue(version: Version, message: string): Version {
  return { ...version, statut: "echec", messageEchec: message };
}

/** Ligne 41 : on garde toujours une version, et la principale ne part pas seule. */
export function verifierSuppression(
  version: Version,
  principaleId: IdVersion,
  nombreDeVersions: number,
): void {
  if (nombreDeVersions <= 1) throw new DerniereVersion();
  if (version.id === principaleId) throw new VersionPrincipale();
}

export function verifierNombreDeVersions(nombreActuel: number): void {
  if (nombreActuel >= VERSIONS_MAX_PAR_SON) {
    throw ValeursInvalides.surChamp(
      "/libelle",
      `Un son compte ${String(VERSIONS_MAX_PAR_SON)} versions au plus.`,
    );
  }
}

/** La principale en tête, puis l'ordre choisi par l'artiste. */
export function trierVersions(
  versions: readonly Version[],
  principaleId: IdVersion,
): readonly Version[] {
  return versions.toSorted((a, b) => {
    if (a.id === principaleId) return -1;
    if (b.id === principaleId) return 1;
    return a.position - b.position;
  });
}

/**
 * Ligne 42 : la liste envoyée contient toutes les versions du son, une fois
 * chacune (le schéma refuse déjà les doublons). Renvoie les versions renumérotées.
 */
export function ordonnerVersions(
  versions: readonly Version[],
  ordre: readonly IdVersion[],
): readonly Version[] {
  const parId = new Map(versions.map((version) => [version.id, version]));
  const complete =
    ordre.length === versions.length &&
    new Set(ordre).size === ordre.length &&
    ordre.every((id) => parId.has(id));
  if (!complete) {
    throw ValeursInvalides.surChamp(
      "/versions",
      "Envoie toutes les versions du son, chacune une seule fois.",
    );
  }
  return ordre.flatMap((id, position) => {
    const version = parId.get(id);
    return version === undefined ? [] : [{ ...version, position }];
  });
}
