import { EcoutesMaxAtteint, PartageExpire, PartageRevoque, ValeursInvalides } from "../erreurs.js";

import type { IdCompte, IdPartage, IdProjet, IdSon, IdSondage } from "../valeurs/identifiants.js";

/** 128 bits d'aléa (contrat, ligne 55) : 22 caractères en base64url. */
export const OCTETS_JETON_PARTAGE = 16;

/** Contrat (CreationPartage) : 10 000 écoutes au plus par lien. */
export const ECOUTES_MAX_PAR_PARTAGE = 10_000;

/** Un motif de révocation tient en 200 caractères (DemandeRevocation). */
export const MOTIF_REVOCATION_LONGUEUR_MAX = 200;

/**
 * Réglages d'un nouveau partage quand l'artiste n'en précise aucun : ceux de
 * l'écran 4, tant que l'artiste n'a pas réglé ses préférences (ligne 12).
 */
export const REGLAGES_PARTAGE_PAR_DEFAUT = {
  expirationJours: 7,
  ecoutesMax: 50,
  commentairesAutorises: true,
  anonymatAutorise: true,
  aveugle: true,
} as const;

/**
 * Ce qui décide si un lien donne encore accès (R10) et si l'anonymat est
 * permis (R15) : la partie du partage que lisent les invités.
 */
export interface AccesPartage {
  readonly id: IdPartage;
  readonly artisteId: IdCompte;
  /** Seule information révélée quand le lien est indisponible. */
  readonly nomSceneArtiste: string;
  readonly expireLe: Date | null;
  readonly revoqueLe: Date | null;
  /** null : écoutes illimitées. */
  readonly ecoutesMax: number | null;
  readonly ecoutesUtilisees: number;
  readonly anonymatAutorise: boolean;
}

export type TypeCible = "son" | "projet" | "sondage";

/** Un partage vise un son, ou un projet entier (M5) ; le sondage voyage avec un son (M4b). */
export interface CibleSon {
  readonly type: "son";
  readonly id: IdSon;
}

export interface CibleProjet {
  readonly type: "projet";
  readonly id: IdProjet;
}

export type CiblePartage = CibleSon | CibleProjet;

export interface Partage extends AccesPartage {
  readonly cible: CiblePartage;
  /** SHA-256 du jeton : c'est elle que l'on cherche quand un lien est ouvert. */
  readonly empreinteJeton: string;
  /**
   * Copie chiffrée du jeton (AES-256-GCM) : l'artiste peut recopier son lien,
   * mais une fuite de la base seule ne donne aucun accès (ADR 0014).
   */
  readonly jetonChiffre: string;
  readonly sondageId: IdSondage | null;
  readonly commentairesAutorises: boolean;
  /** R4 : les avis des autres restent masqués tant qu'on n'a pas donné le sien. */
  readonly aveugle: boolean;
  readonly motifRevocation: string | null;
  /**
   * Retiré de la liste de l'artiste (ligne 87, ADR 0027) : suppression logique,
   * pour que les écoutes, commentaires et votes du lien restent comptés.
   */
  readonly masqueLe: Date | null;
  readonly creeLe: Date;
}

export type EtatPartage = "valide" | "expire" | "revoque" | "epuise";

/** Le statut tel que l'API le présente à l'artiste (StatutPartage). */
export type StatutPartage = "actif" | "expire" | "revoque" | "epuise";

/**
 * R10 : un lien expiré, révoqué ou épuisé ne donne plus accès. La révocation,
 * geste explicite de l'artiste, l'emporte sur l'expiration.
 */
export function etatPartage(partage: AccesPartage, maintenant: Date): EtatPartage {
  if (partage.revoqueLe !== null && partage.revoqueLe.getTime() <= maintenant.getTime()) {
    return "revoque";
  }
  if (partage.expireLe !== null && partage.expireLe.getTime() <= maintenant.getTime()) {
    return "expire";
  }
  if (partage.ecoutesMax !== null && partage.ecoutesUtilisees >= partage.ecoutesMax) {
    return "epuise";
  }
  return "valide";
}

export function statutPartage(partage: AccesPartage, maintenant: Date): StatutPartage {
  const etat = etatPartage(partage, maintenant);
  return etat === "valide" ? "actif" : etat;
}

export interface OptionsAcces {
  /**
   * Vrai quand l'action ne consomme pas d'écoute : un lien épuisé laisse
   * relire une écoute déjà ouverte, ou s'identifier comme invité.
   */
  readonly epuiseAccepte?: boolean;
}

/** R10 : lève le 410 qui convient, en ne révélant que le nom de l'artiste. */
export function exigerPartageAccessible(
  partage: AccesPartage,
  maintenant: Date,
  options: OptionsAcces = {},
): void {
  switch (etatPartage(partage, maintenant)) {
    case "revoque": {
      throw new PartageRevoque(partage.nomSceneArtiste);
    }
    case "expire": {
      throw new PartageExpire(partage.nomSceneArtiste);
    }
    case "epuise": {
      if (options.epuiseAccepte === true) return;
      throw new EcoutesMaxAtteint(partage.nomSceneArtiste);
    }
    case "valide": {
      return;
    }
  }
}

/** Un lien qui expire dans le passé ne servirait à rien : refusé. */
export function verifierExpiration(expireLe: Date | null, maintenant: Date): void {
  if (expireLe !== null && expireLe.getTime() <= maintenant.getTime()) {
    throw ValeursInvalides.surChamp("/expireLe", "Choisis une date d'expiration à venir.");
  }
}

const MS_PAR_JOUR = 86_400_000;

/** L'expiration par défaut : sept jours après la création (écran 4). */
/** La fin d'un lien qui vit `jours` jours ; null : il n'expire jamais. */
export function expirationDans(maintenant: Date, jours: number | null): Date | null {
  return jours === null ? null : new Date(maintenant.getTime() + jours * MS_PAR_JOUR);
}

/** Motif facultatif : espaces retirés, vide = pas de motif. */
export function normaliserMotif(motif: string | undefined): string | null {
  const nettoye = motif?.trim() ?? "";
  if (nettoye.length === 0) return null;
  if (nettoye.length > MOTIF_REVOCATION_LONGUEUR_MAX) {
    throw ValeursInvalides.surChamp(
      "/motif",
      `Le motif tient en ${String(MOTIF_REVOCATION_LONGUEUR_MAX)} caractères.`,
    );
  }
  return nettoye;
}
