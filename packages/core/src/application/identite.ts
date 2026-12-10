import { NonAuthentifie } from "../domain/erreurs.js";

import type { Role } from "../domain/comptes/compte.js";
import type { IdCompte, IdInvite, IdSession } from "../domain/valeurs/identifiants.js";

export interface CompteConnecte {
  readonly id: IdCompte;
  readonly role: Role;
  readonly sessionId: IdSession;
  readonly sessionExpireLe: Date;
  /** Vrai si cette requête a repoussé l'expiration : le cookie doit suivre. */
  readonly sessionProlongee: boolean;
}

export interface InviteReconnu {
  readonly id: IdInvite;
}

/**
 * Qui fait la requête : chaque cas d'usage la reçoit et vérifie lui-même les
 * droits (OWASP API1 et API5). Une même personne peut avoir une session et un
 * jeton d'invité : c'est ce qui permet de rattacher l'invité au compte.
 */
export interface Identite {
  readonly compte: CompteConnecte | null;
  readonly invite: InviteReconnu | null;
}

export const ANONYME: Identite = { compte: null, invite: null };

export function exigerCompte(identite: Identite): CompteConnecte {
  if (identite.compte === null) throw new NonAuthentifie();
  return identite.compte;
}

export function exigerInvite(identite: Identite): InviteReconnu {
  if (identite.invite === null) throw new NonAuthentifie();
  return identite.invite;
}
