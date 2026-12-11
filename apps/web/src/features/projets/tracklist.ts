import type { Decision, SonDuProjet } from "./types";

type Ligne = Pick<SonDuProjet, "sonId" | "decision">;

/**
 * Écran 2 : remonte un son retenu d'un cran dans la tracklist. La liste
 * complète garde son ordre ; seules les places des deux retenus s'échangent.
 */
export function monter<T extends Ligne>(sons: readonly T[], sonId: string): T[] {
  const liste = [...sons];
  const index = liste.findIndex((son) => son.sonId === sonId);
  if (index < 0) return liste;
  let precedent = index - 1;
  while (precedent >= 0 && liste[precedent]?.decision !== "retenu") precedent -= 1;
  const courant = liste[index];
  const autre = liste[precedent];
  if (precedent < 0 || courant === undefined || autre === undefined) return liste;
  liste[precedent] = courant;
  liste[index] = autre;
  return liste;
}

/** La même liste, ce son passé à cette décision. */
export function avecDecision<T extends Ligne>(
  sons: readonly T[],
  sonId: string,
  decision: Decision,
): T[] {
  return sons.map((son) => (son.sonId === sonId ? { ...son, decision } : son));
}

/** Le candidat au meilleur taux d'écoute complète, à proposer pour une place libre. */
export function suggestion(sons: readonly SonDuProjet[]): SonDuProjet | null {
  let meilleur: SonDuProjet | null = null;
  for (const son of sons) {
    if (son.decision !== "candidat" || son.tauxEcouteComplete === null) continue;
    if (meilleur === null || son.tauxEcouteComplete > (meilleur.tauxEcouteComplete ?? 0)) {
      meilleur = son;
    }
  }
  return meilleur;
}

/** 575 000 ms → « 9:35 ». */
export function dureeTotale(durees: readonly (number | null | undefined)[]): string {
  const secondes = Math.round(
    durees.reduce<number>((total, duree) => total + (duree ?? 0), 0) / 1000,
  );
  return `${String(Math.floor(secondes / 60))}:${String(secondes % 60).padStart(2, "0")}`;
}
