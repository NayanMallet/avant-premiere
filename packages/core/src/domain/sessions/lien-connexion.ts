import type { IdCompte } from "../valeurs/identifiants.js";

/** R18 : un lien de connexion vit 15 minutes. */
export const DUREE_LIEN_CONNEXION_MS = 15 * 60 * 1000;
/** 256 bits d'aléa, comme le prévoit le schéma JetonLien du contrat. */
export const OCTETS_JETON_LIEN = 32;

export interface LienConnexion {
  readonly empreinteJeton: string;
  readonly compteId: IdCompte;
  readonly creeLe: Date;
  readonly expireLe: Date;
  readonly utiliseLe: Date | null;
}

export type EtatLienConnexion = "utilisable" | "expire" | "deja-utilise";

/** R18 : un lien de connexion sert une fois et vit 15 minutes. */
export function etatLienConnexion(lien: LienConnexion, maintenant: Date): EtatLienConnexion {
  if (lien.utiliseLe !== null) return "deja-utilise";
  if (lien.expireLe.getTime() <= maintenant.getTime()) return "expire";
  return "utilisable";
}

export function expirationLienConnexion(maintenant: Date): Date {
  return new Date(maintenant.getTime() + DUREE_LIEN_CONNEXION_MS);
}
