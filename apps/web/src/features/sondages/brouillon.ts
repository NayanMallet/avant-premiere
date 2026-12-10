import { lirePosition } from "@/shared/lib/temps";

import type { BrouillonOption, CreationSondage } from "./types";

export const LETTRES = ["A", "B", "C", "D"] as const;
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 4;
const LONGUEUR_QUESTION = 140;

/** Ce que l'artiste saisit dans « Nouveau sondage » (écran 14). */
export interface SaisieSondage {
  question: string;
  options: BrouillonOption[];
  aveugle: boolean;
  resultatsApresVote: boolean;
  /** Jour de clôture (AAAA-MM-JJ), vide pour un sondage clos à la main. */
  cloture: string;
}

export type ErreursSondage = Record<string, string>;

export function nouvelleOption(cle: number, sonId = ""): BrouillonOption {
  return { cle, type: "version", sonId, versionId: "", libelleVersion: "", debut: "", fin: "" };
}

type Option = CreationSondage["options"][number];

function optionVersion(option: BrouillonOption, erreurs: ErreursSondage): Option | undefined {
  if (option.versionId === "") {
    erreurs[`version-${String(option.cle)}`] = "Choisis la version à opposer.";
    return undefined;
  }
  return { libelle: option.libelleVersion, versionId: option.versionId };
}

function optionExtrait(
  option: BrouillonOption,
  lettre: string,
  erreurs: ErreursSondage,
): Option | undefined {
  const debutMs = lirePosition(option.debut);
  const finMs = lirePosition(option.fin);
  if (debutMs === undefined || finMs === undefined || finMs <= debutMs) {
    erreurs[`extrait-${String(option.cle)}`] =
      "Indique un début et une fin au format m:ss, la fin après le début.";
    return undefined;
  }
  return { libelle: `Extrait ${lettre}`, sonId: option.sonId, debutMs, finMs };
}

function versOption(
  option: BrouillonOption,
  index: number,
  erreurs: ErreursSondage,
): Option | undefined {
  if (option.sonId === "") {
    erreurs[`son-${String(option.cle)}`] = "Choisis un son.";
    return undefined;
  }
  return option.type === "version"
    ? optionVersion(option, erreurs)
    : optionExtrait(option, LETTRES[index] ?? "", erreurs);
}

/** La fin du jour choisi, à l'heure locale : le sondage reste ouvert toute la journée. */
function finDuJour(jour: string): string {
  return new Date(`${jour}T23:59:59`).toISOString();
}

/**
 * Vérifie la saisie comme l'API le fera (R20 : 2 à 4 options), pour dire
 * tout de suite ce qui manque ; l'API reste juge (versions prêtes, durées).
 */
export function construireSondage(
  saisie: SaisieSondage,
): { corps: CreationSondage } | { erreurs: ErreursSondage } {
  const erreurs: ErreursSondage = {};
  const question = saisie.question.trim();
  if (question === "") erreurs.question = "Écris la question posée à tes proches.";
  else if (question.length > LONGUEUR_QUESTION)
    erreurs.question = `${String(LONGUEUR_QUESTION)} caractères au plus.`;
  const options = saisie.options.map((option, index) => versOption(option, index, erreurs));
  if (Object.keys(erreurs).length > 0) return { erreurs };
  return {
    corps: {
      question,
      options: options.filter((option): option is Option => option !== undefined),
      aveugle: saisie.aveugle,
      resultatsVisibles: saisie.resultatsApresVote ? "apres_vote" : "artiste",
      clotureLe: saisie.cloture === "" ? null : finDuJour(saisie.cloture),
    },
  };
}
