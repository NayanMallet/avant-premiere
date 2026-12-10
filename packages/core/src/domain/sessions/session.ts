import type { IdCompte, IdSession } from "../valeurs/identifiants.js";

const MS_PAR_JOUR = 86_400_000;

/** Expiration glissante : une session inactive 30 jours se ferme. */
export const DUREE_SESSION_MS = 30 * MS_PAR_JOUR;
/**
 * On ne repousse l'expiration qu'une fois par jour au plus : chaque requête
 * n'a pas à écrire en base.
 */
export const INTERVALLE_PROLONGATION_MS = MS_PAR_JOUR;
/** 256 bits d'aléa pour un jeton de session. */
export const OCTETS_JETON_SESSION = 32;

/** Le jeton lui-même ne vit que dans le cookie : la base n'en garde que l'empreinte. */
export interface Session {
  readonly id: IdSession;
  readonly compteId: IdCompte;
  readonly empreinteJeton: string;
  readonly creeLe: Date;
  readonly expireLe: Date;
}

export function nouvelleExpiration(maintenant: Date): Date {
  return new Date(maintenant.getTime() + DUREE_SESSION_MS);
}

export function sessionExpiree(session: Session, maintenant: Date): boolean {
  return session.expireLe.getTime() <= maintenant.getTime();
}

/** Vrai si la dernière prolongation date de plus d'un jour. */
export function doitProlonger(session: Session, maintenant: Date): boolean {
  const restant = session.expireLe.getTime() - maintenant.getTime();
  return restant < DUREE_SESSION_MS - INTERVALLE_PROLONGATION_MS;
}
