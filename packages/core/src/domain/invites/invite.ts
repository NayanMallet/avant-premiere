import type { IdCompte, IdInvite, IdPartage } from "../valeurs/identifiants.js";
import type { Prenom } from "../valeurs/prenom.js";

/** 256 bits d'aléa pour le jeton d'appareil. */
export const OCTETS_JETON_INVITE = 32;

/**
 * Nouveaux invités d'un même partage sur une heure glissante (OWASP API6) :
 * assez pour une famille ou un public de concert, pas pour bourrer les votes
 * d'un sondage depuis plusieurs adresses IP.
 */
export const INVITES_MAX_PAR_HEURE = 100;
export const FENETRE_INVITES_MS = 60 * 60_000;

/**
 * Un proche sans compte, reconnu par le jeton d'appareil gardé dans un cookie
 * httpOnly. C'est cette identité qui rend « un vote par personne » vérifiable.
 */
export interface Invite {
  readonly id: IdInvite;
  readonly empreinteJeton: string;
  /** Le partage par lequel l'invité est arrivé : ses réglages s'appliquent (R15). */
  readonly partageId: IdPartage;
  readonly prenom: Prenom | null;
  /** null tant que l'invité n'a pas choisi : jamais présélectionné. */
  readonly anonyme: boolean | null;
  /** Compte auquel l'invité a été rattaché (« Garde tes sons »). */
  readonly compteId: IdCompte | null;
  readonly creeLe: Date;
}

export interface ChoixIdentiteInvite {
  readonly prenom?: Prenom;
  readonly anonyme?: boolean;
}

export function choisirIdentite(invite: Invite, choix: ChoixIdentiteInvite): Invite {
  return {
    ...invite,
    prenom: choix.prenom ?? invite.prenom,
    anonyme: choix.anonyme ?? invite.anonyme,
  };
}
