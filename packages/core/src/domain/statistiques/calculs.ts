import type { Passage } from "../ecoutes/ecoute.js";
import type { IdSon, IdVersion } from "../valeurs/identifiants.js";

/** R21 : sous 5 auditeurs, on ne tranche pas. */
export const AUDITEURS_MIN = 5;
/** Une écoute est complète quand elle a joué au moins 90 % du son (contrat, ligne 75). */
export const SEUIL_ECOUTE_COMPLETE = 0.9;
/** Largeur d'une tranche de la carte de chaleur. */
export const PAS_MS = 1000;
/** Le pic : la fenêtre de 15 s la plus jouée. */
export const FENETRE_PIC_MS = 15_000;
/** Un passage rejoué recouvre au moins une seconde déjà entendue dans la même écoute. */
export const RECOUVREMENT_REECOUTE_MS = 1000;

/** Un passage, avec la version jouée à ce moment-là. */
export interface PassageJoue extends Passage {
  readonly versionId: IdVersion;
}

/**
 * Une écoute telle que la voient les statistiques : qui (sans dire qui),
 * et ce qui a été joué, dans l'ordre de réception.
 */
export interface EcouteObservee {
  readonly sonId: IdSon;
  /** Empreinte stable de l'auditeur (compte ou invité) : sert à compter les personnes. */
  readonly auditeur: string;
  readonly anonyme: boolean;
  readonly passages: readonly PassageJoue[];
}

/** Durée réellement couverte par des passages, sans compter deux fois un recouvrement. */
export function couverture(passages: readonly Passage[]): number {
  const tries = passages
    .filter((passage) => passage.finMs > passage.debutMs)
    .toSorted((a, b) => a.debutMs - b.debutMs);
  let total = 0;
  let finCourante = Number.NEGATIVE_INFINITY;
  for (const passage of tries) {
    const debut = Math.max(passage.debutMs, finCourante);
    if (passage.finMs > debut) total += passage.finMs - debut;
    finCourante = Math.max(finCourante, passage.finMs);
  }
  return total;
}

export function estComplete(ecoute: EcouteObservee, dureeMs: number): boolean {
  if (dureeMs <= 0) return false;
  return couverture(ecoute.passages) >= SEUIL_ECOUTE_COMPLETE * dureeMs;
}

/**
 * Réécoutes d'une écoute : le nombre de passages qui rejouent au moins une
 * seconde déjà entendue plus tôt dans la même écoute (« Nombre de fois qu'un
 * passage a été rejoué »).
 */
export function reecoutesDe(passages: readonly Passage[]): number {
  let reecoutes = 0;
  const entendus: Passage[] = [];
  for (const passage of passages) {
    const deja = couverture(entendus.map((ancien) => intersection(ancien, passage)));
    if (deja >= RECOUVREMENT_REECOUTE_MS) reecoutes += 1;
    entendus.push(passage);
  }
  return reecoutes;
}

function intersection(a: Passage, b: Passage): Passage {
  const debutMs = Math.max(a.debutMs, b.debutMs);
  return { debutMs, finMs: Math.max(debutMs, Math.min(a.finMs, b.finMs)) };
}

/** Écoutes qui ont joué quelque chose : la base de tous les taux. */
export function ecoutesJouees(ecoutes: readonly EcouteObservee[]): readonly EcouteObservee[] {
  return ecoutes.filter((ecoute) => couverture(ecoute.passages) > 0);
}

/** Part des écoutes jouées qui sont complètes ; null s'il n'y en a aucune. */
export function tauxEcouteComplete(
  ecoutes: readonly EcouteObservee[],
  dureeMs: number,
): number | null {
  const jouees = ecoutesJouees(ecoutes);
  if (jouees.length === 0) return null;
  const completes = jouees.filter((ecoute) => estComplete(ecoute, dureeMs)).length;
  return arrondir(completes / jouees.length);
}

/** Trois décimales suffisent à un pourcentage à une décimale près. */
export function arrondir(valeur: number): number {
  return Math.round(valeur * 1000) / 1000;
}

export interface Auditeurs {
  readonly auditeurs: number;
  readonly anonymes: number;
}

/** Personnes distinctes ; anonyme si elle a choisi l'anonymat sur l'une de ses écoutes. */
export function compterAuditeurs(ecoutes: readonly EcouteObservee[]): Auditeurs {
  const anonymat = new Map<string, boolean>();
  for (const ecoute of ecoutes) {
    anonymat.set(ecoute.auditeur, (anonymat.get(ecoute.auditeur) ?? false) || ecoute.anonyme);
  }
  return {
    auditeurs: anonymat.size,
    anonymes: [...anonymat.values()].filter(Boolean).length,
  };
}

/** Lectures de chaque tranche d'une seconde : la carte de chaleur des réécoutes. */
export function lecturesParTranche(
  ecoutes: readonly EcouteObservee[],
  dureeMs: number,
): readonly number[] {
  const tranches = Array.from({ length: Math.ceil(dureeMs / PAS_MS) }, () => 0);
  for (const passage of ecoutes.flatMap((ecoute) => ecoute.passages)) {
    for (const index of tranchesTouchees(passage, tranches.length)) {
      tranches[index] = (tranches[index] ?? 0) + 1;
    }
  }
  return tranches;
}

function tranchesTouchees(passage: Passage, nombre: number): readonly number[] {
  if (passage.finMs <= passage.debutMs) return [];
  const premiere = Math.floor(passage.debutMs / PAS_MS);
  const derniere = Math.min(nombre - 1, Math.ceil(passage.finMs / PAS_MS) - 1);
  return Array.from({ length: Math.max(0, derniere - premiere + 1) }, (_, i) => premiere + i);
}

/**
 * Rétention : pour chaque tranche, la part des écoutes jouées qui l'ont
 * entendue au moins une fois. Ramenée à 1000 points au plus.
 */
export function retention(
  ecoutes: readonly EcouteObservee[],
  dureeMs: number,
): readonly { readonly positionMs: number; readonly part: number }[] {
  const jouees = ecoutesJouees(ecoutes);
  const nombre = Math.ceil(dureeMs / PAS_MS);
  if (jouees.length === 0 || nombre === 0) return [];
  const entendues = Array.from({ length: nombre }, () => 0);
  for (const ecoute of jouees) {
    const touchees = new Set(ecoute.passages.flatMap((p) => tranchesTouchees(p, nombre)));
    for (const index of touchees) entendues[index] = (entendues[index] ?? 0) + 1;
  }
  const pas = Math.ceil(nombre / 1000);
  return entendues
    .filter((_, index) => index % pas === 0)
    .map((valeur, rang) => ({
      positionMs: rang * pas * PAS_MS,
      part: arrondir(valeur / jouees.length),
    }));
}

export interface Pic {
  readonly debutMs: number;
  readonly finMs: number;
  readonly lectures: number;
}

/**
 * La fenêtre de 15 s la plus jouée (la première en cas d'égalité) ; null sans
 * lecture. `lectures` : la moyenne, arrondie, des lectures de ses secondes.
 */
export function pic(lectures: readonly number[], dureeMs: number): Pic | null {
  const largeur = Math.min(lectures.length, FENETRE_PIC_MS / PAS_MS);
  let meilleure = 0;
  let debutMeilleur = 0;
  let somme = 0;
  for (const [index, valeur] of lectures.entries()) {
    somme += valeur - (index >= largeur ? (lectures[index - largeur] ?? 0) : 0);
    if (index >= largeur - 1 && somme > meilleure) {
      meilleure = somme;
      debutMeilleur = (index - largeur + 1) * PAS_MS;
    }
  }
  if (meilleure === 0) return null;
  return {
    debutMs: debutMeilleur,
    finMs: Math.min(dureeMs, debutMeilleur + FENETRE_PIC_MS),
    lectures: Math.round(meilleure / largeur),
  };
}
