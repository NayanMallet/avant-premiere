import { ValeursInvalides } from "../erreurs.js";

import type {
  IdCommentaire,
  IdCompte,
  IdInvite,
  IdPartage,
  IdSon,
  IdVersion,
} from "../valeurs/identifiants.js";
import type { Prenom } from "../valeurs/prenom.js";

/** R20 : un commentaire tient en 500 caractères. */
export const LONGUEUR_MAX_COMMENTAIRE = 500;

/** Ce que voit le lecteur d'un commentaire : un prénom, ou l'anonymat choisi (R15). */
export interface AuteurCommentaire {
  readonly prenom: Prenom | null;
  readonly anonyme: boolean;
}

/**
 * Un commentaire horodaté : posé à un instant d'une version (« Commenter à
 * 1:12 », ligne 65). L'auteur est figé au moment d'écrire : changer plus tard
 * de prénom ne réécrit pas ce qui a été dit.
 */
export interface Commentaire {
  readonly id: IdCommentaire;
  readonly sonId: IdSon;
  readonly versionId: IdVersion;
  /** Le partage par lequel l'auteur est venu ; null pour l'artiste ou un son public. */
  readonly partageId: IdPartage | null;
  /** Exactement l'un des deux. */
  readonly compteId: IdCompte | null;
  readonly inviteId: IdInvite | null;
  readonly auteur: AuteurCommentaire;
  readonly positionMs: number;
  readonly texte: string;
  readonly creeLe: Date;
}

/** Le texte nettoyé de ses blancs de bord : vide ou trop long, il est refusé (R20). */
export function normaliserTexte(texte: string): string {
  const propre = texte.trim();
  if (propre.length === 0 || propre.length > LONGUEUR_MAX_COMMENTAIRE) {
    throw ValeursInvalides.surChamp(
      "/texte",
      `Écris entre 1 et ${String(LONGUEUR_MAX_COMMENTAIRE)} caractères.`,
    );
  }
  return propre;
}
