import { OptionInconnue, PositionHorsDuree, SondageClos, ValeursInvalides } from "../erreurs.js";

import type {
  IdCompte,
  IdInvite,
  IdOption,
  IdSon,
  IdSondage,
  IdVersion,
} from "../valeurs/identifiants.js";

/** R20 : 2 à 4 options par sondage. */
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 4;
export const LONGUEUR_MAX_QUESTION = 140;
export const LONGUEUR_MAX_LIBELLE_OPTION = 60;

/** Ce que l'on départage : un mix entier, ou un passage d'un son. */
export type CibleOption =
  | { readonly type: "version"; readonly versionId: IdVersion }
  | {
      readonly type: "extrait";
      readonly sonId: IdSon;
      readonly debutMs: number;
      readonly finMs: number;
    };

export interface OptionSondage {
  readonly id: IdOption;
  readonly libelle: string;
  readonly cible: CibleOption;
}

/** Qui voit les résultats : l'artiste seul, ou aussi chaque votant après son vote (R3). */
export type VisibiliteResultats = "artiste" | "apres_vote";

export type StatutSondage = "ouvert" | "clos";

/** Écran 14 : une question posée aux proches, entre deux à quatre options. */
export interface Sondage {
  readonly id: IdSondage;
  readonly artisteId: IdCompte;
  readonly question: string;
  readonly options: readonly OptionSondage[];
  /** Options renommées A, B… et mélangées pour chaque votant. */
  readonly aveugle: boolean;
  /** Clôture prévue ; null : ouvert jusqu'à « Clore maintenant ». */
  readonly clotureLe: Date | null;
  /** Clôture effective, à la main (ligne 74). */
  readonly closLe: Date | null;
  readonly resultatsVisibles: VisibiliteResultats;
  readonly creeLe: Date;
}

/** Un vote, rattaché à un compte ou à un invité : c'est ce qui rend R1 vérifiable. */
export interface Vote {
  readonly sondageId: IdSondage;
  readonly optionId: IdOption;
  readonly compteId: IdCompte | null;
  readonly inviteId: IdInvite | null;
  readonly voteLe: Date;
}

/** Clos à la main, ou parce que sa date de clôture est passée (R2). */
export function statutSondage(sondage: Sondage, maintenant: Date): StatutSondage {
  if (sondage.closLe !== null) return "clos";
  if (sondage.clotureLe !== null && sondage.clotureLe.getTime() <= maintenant.getTime()) {
    return "clos";
  }
  return "ouvert";
}

/** La date à laquelle il a fermé, ou fermera ; null s'il n'a pas de fin prévue. */
export function clotureEffective(sondage: Sondage): Date | null {
  return sondage.closLe ?? sondage.clotureLe;
}

/** R2 : plus de vote ni de changement une fois clos. */
export function exigerOuvert(sondage: Sondage, maintenant: Date): void {
  if (statutSondage(sondage, maintenant) === "clos") throw new SondageClos();
}

export function exigerOption(sondage: Sondage, optionId: string): OptionSondage {
  const option = sondage.options.find((candidate) => candidate.id === optionId);
  if (option === undefined) throw new OptionInconnue();
  return option;
}

/** Question et libellés sans blancs de bord, non vides (R20). */
export function normaliserQuestion(question: string): string {
  const propre = question.trim();
  if (propre.length === 0 || propre.length > LONGUEUR_MAX_QUESTION) {
    throw ValeursInvalides.surChamp("/question", "Pose une question de 1 à 140 caractères.");
  }
  return propre;
}

export function normaliserLibelle(libelle: string, index: number): string {
  const propre = libelle.trim();
  if (propre.length === 0 || propre.length > LONGUEUR_MAX_LIBELLE_OPTION) {
    throw ValeursInvalides.surChamp(
      `/options/${String(index)}/libelle`,
      "Donne un nom de 1 à 60 caractères à cette option.",
    );
  }
  return propre;
}

export function verifierNombreOptions(nombre: number): void {
  if (nombre < OPTIONS_MIN || nombre > OPTIONS_MAX) {
    throw ValeursInvalides.surChamp("/options", "Propose entre 2 et 4 options.");
  }
}

/** R14 : un extrait commence avant de finir, et tient dans la durée du son. */
export function verifierExtrait(
  debutMs: number,
  finMs: number,
  dureeMs: number,
  index: number,
): void {
  if (finMs <= debutMs) {
    throw ValeursInvalides.surChamp(
      `/options/${String(index)}/finMs`,
      "La fin de l'extrait doit venir après son début.",
    );
  }
  if (debutMs < 0 || finMs > dureeMs) throw new PositionHorsDuree(dureeMs);
}

/** « Option A », « Option B »… : le nom montré à la place du vrai en aveugle. */
export function lettreOption(index: number): string {
  return String.fromCodePoint(65 + index);
}

/**
 * L'ordre des options pour un votant donné : stable pour lui (il retrouve le
 * même ordre en revenant), différent d'un votant à l'autre. `graine` est une
 * empreinte de son identité, jamais l'identité elle-même.
 */
export function ordrePourVotant<T extends { readonly id: string }>(
  options: readonly T[],
  graine: string,
): readonly T[] {
  return [...options].sort((a, b) => {
    const cleA = hacherCourt(`${graine}:${a.id}`);
    const cleB = hacherCourt(`${graine}:${b.id}`);
    return cleA - cleB || a.id.localeCompare(b.id);
  });
}

/** FNV-1a 32 bits : un mélange déterministe, pas une protection cryptographique. */
function hacherCourt(texte: string): number {
  let empreinte = 0x81_1c_9d_c5;
  for (let index = 0; index < texte.length; index += 1) {
    empreinte ^= texte.codePointAt(index) ?? 0;
    empreinte = Math.imul(empreinte, 0x01_00_01_93) >>> 0;
  }
  return empreinte;
}

/** Une clôture déjà passée fermerait le sondage avant le premier vote : refusée. */
export function verifierCloture(clotureLe: Date | null, maintenant: Date): void {
  if (clotureLe !== null && clotureLe.getTime() <= maintenant.getTime()) {
    throw ValeursInvalides.surChamp("/clotureLe", "Choisis une date de clôture à venir.");
  }
}
