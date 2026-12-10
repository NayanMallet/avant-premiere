import { AucunSonRetenu, ProjetDejaValide, ProjetValide, ValeursInvalides } from "../erreurs.js";

import type { Genre, Visibilite } from "../sons/son.js";
import type { IdCompte, IdProjet, IdSon } from "../valeurs/identifiants.js";

export const TYPES_PROJET = ["ep", "album"] as const;
export type TypeProjet = (typeof TYPES_PROJET)[number];

/** Le sort d'un son dans un projet (écran 2) : la tracklist, ce sont les « retenu ». */
export const DECISIONS = ["candidat", "retenu", "ecarte"] as const;
export type Decision = (typeof DECISIONS)[number];

/** Contrat : 200 sons par projet, 40 dans la tracklist. */
export const SONS_MAX_PAR_PROJET = 200;
export const TRACKLIST_MAX = 40;

export const TRIS_PROJETS = ["-creeLe", "creeLe", "titre"] as const;
export type TriProjets = (typeof TRIS_PROJETS)[number];

/** Ce que l'artiste décrit de son EP ou de son album (écran 10). */
export interface InfosProjet {
  readonly titre: string;
  readonly type: TypeProjet;
  /** Date seule (AAAA-MM-JJ) : un jour de sortie, sans fuseau. */
  readonly sortiePrevueLe: string | null;
  readonly genre: Genre | null;
  readonly description: string | null;
  readonly visibilite: Visibilite;
  /** Nombre de places visées dans la tracklist (« 6 candidats pour 4 places »). */
  readonly placesVisees: number | null;
}

export interface Projet extends InfosProjet {
  readonly id: IdProjet;
  readonly artisteId: IdCompte;
  readonly pochetteCle: string | null;
  /** Date de validation de la tracklist ; non nulle : la tracklist est verrouillée (R8). */
  readonly valideLe: Date | null;
  readonly creeLe: Date;
}

/** Un son du projet, à sa place (1, 2…) dans l'ordre choisi par l'artiste. */
export interface SonDuProjet {
  readonly sonId: IdSon;
  readonly decision: Decision;
  readonly position: number;
}

export const clesStockageProjet = {
  pochette: (projetId: IdProjet): string => `projets/${projetId}/pochette`,
} as const;

/** Un projet programmé sort à une date : il lui faut sa date de sortie. */
export function verifierInfosProjet(infos: InfosProjet): void {
  if (infos.visibilite === "programmee" && infos.sortiePrevueLe === null) {
    throw ValeursInvalides.surChamp(
      "/sortiePrevueLe",
      "Choisis la date de sortie du projet programmé.",
    );
  }
}

/** R8 : une tracklist validée est verrouillée ; on la déverrouille avant de la modifier. */
export function exigerDeverrouille(projet: Projet): void {
  if (projet.valideLe !== null) throw new ProjetValide();
}

/** La tracklist : les sons « retenu », dans l'ordre du projet. */
export function tracklist(sons: readonly SonDuProjet[]): readonly IdSon[] {
  return sons
    .filter((son) => son.decision === "retenu")
    .toSorted((a, b) => a.position - b.position)
    .map((son) => son.sonId);
}

/** Ligne 53 : on ne valide qu'une fois, et jamais une tracklist vide. */
export function verifierValidation(projet: Projet, sons: readonly SonDuProjet[]): void {
  if (projet.valideLe !== null) throw new ProjetDejaValide();
  if (tracklist(sons).length === 0) throw new AucunSonRetenu();
}

export interface EntreeListe {
  readonly sonId: IdSon;
  readonly decision: Decision;
}

/**
 * Ligne 50 : la liste envoyée remplace la précédente. Un son n'y figure
 * qu'une fois, et la tracklist tient en 40 sons. Les positions suivent
 * l'ordre reçu, à partir de 1.
 */
export function ordonnerListe(entrees: readonly EntreeListe[]): readonly SonDuProjet[] {
  const vus = new Set<IdSon>();
  for (const [index, entree] of entrees.entries()) {
    if (vus.has(entree.sonId)) {
      throw ValeursInvalides.surChamp(
        `/sons/${String(index)}/sonId`,
        "Ce son est déjà dans la liste.",
      );
    }
    vus.add(entree.sonId);
  }
  const sons = entrees.map((entree, index) => ({ ...entree, position: index + 1 }));
  if (tracklist(sons).length > TRACKLIST_MAX) {
    throw ValeursInvalides.surChamp("/sons", "Une tracklist compte 40 sons au plus.");
  }
  return sons;
}
