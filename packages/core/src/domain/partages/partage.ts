import type { IdCompte, IdPartage } from "../valeurs/identifiants.js";

/**
 * Ce que le jalon M1 sait d'un partage : de quoi décider si son lien donne
 * encore accès (R10) et si l'anonymat est permis (R15). Le partage complet
 * (son, projet, réglages) arrive avec le jalon M3.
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

export type EtatPartage = "valide" | "expire" | "revoque" | "epuise";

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
