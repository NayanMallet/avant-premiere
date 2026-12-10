import {
  AUDITEURS_MIN,
  arrondir,
  compterAuditeurs,
  couverture,
  ecoutesJouees,
  reecoutesDe,
  tauxEcouteComplete,
} from "./calculs.js";

import type { IdSon } from "../valeurs/identifiants.js";
import type { EcouteObservee } from "./calculs.js";

/** Les chiffres d'un son, d'une version ou d'un projet (écrans 2 et 3). */
export interface Resume {
  readonly ecoutes: number;
  readonly auditeurs: number;
  readonly auditeursAnonymes: number;
  readonly tauxEcouteComplete: number | null;
  readonly reecoutes: number;
  /** Part moyenne du son jouée par écoute : la rétention en un chiffre. */
  readonly retentionMoyenne: number | null;
  readonly dureeMoyenneEcouteMs: number | null;
  readonly votes: number;
  /** R21 : au moins 5 auditeurs. */
  readonly assezDeDonnees: boolean;
}

export function resumer(
  ecoutes: readonly EcouteObservee[],
  dureeMs: number,
  votes: number,
): Resume {
  const jouees = ecoutesJouees(ecoutes);
  const { auditeurs, anonymes } = compterAuditeurs(ecoutes);
  const couvertures = jouees.map((ecoute) => couverture(ecoute.passages));
  const moyenne =
    couvertures.length === 0
      ? null
      : couvertures.reduce((total, valeur) => total + valeur, 0) / couvertures.length;
  return {
    ecoutes: ecoutes.length,
    auditeurs,
    auditeursAnonymes: anonymes,
    tauxEcouteComplete: tauxEcouteComplete(ecoutes, dureeMs),
    reecoutes: ecoutes.reduce((total, ecoute) => total + reecoutesDe(ecoute.passages), 0),
    retentionMoyenne:
      moyenne === null || dureeMs <= 0 ? null : arrondir(Math.min(1, moyenne / dureeMs)),
    dureeMoyenneEcouteMs: moyenne === null ? null : Math.round(moyenne),
    votes,
    assezDeDonnees: auditeurs >= AUDITEURS_MIN,
  };
}

/**
 * Ligne 52 : les chiffres d'un projet. Les écoutes s'additionnent ; une
 * personne qui a écouté trois sons compte une fois ; le taux d'écoute
 * complète est pondéré par les écoutes jouées de chaque son.
 */
export function resumerProjet(
  parSon: readonly { readonly ecoutes: readonly EcouteObservee[]; readonly resume: Resume }[],
): Pick<Resume, "ecoutes" | "auditeurs" | "auditeursAnonymes" | "tauxEcouteComplete" | "votes"> {
  const toutes = parSon.flatMap((son) => son.ecoutes);
  const { auditeurs, anonymes } = compterAuditeurs(toutes);
  let jouees = 0;
  let completes = 0;
  for (const son of parSon) {
    const nombre = ecoutesJouees(son.ecoutes).length;
    jouees += nombre;
    completes += (son.resume.tauxEcouteComplete ?? 0) * nombre;
  }
  return {
    ecoutes: toutes.length,
    auditeurs,
    auditeursAnonymes: anonymes,
    tauxEcouteComplete: jouees === 0 ? null : arrondir(completes / jouees),
    votes: parSon.reduce((total, son) => total + son.resume.votes, 0),
  };
}

export const CRITERES_CLASSEMENT = ["global", "retention", "reecoutes", "votes"] as const;
export type CritereClassement = (typeof CRITERES_CLASSEMENT)[number];

export interface EntreeClassement {
  readonly rang: number;
  readonly sonId: IdSon;
  /** Sur 100. */
  readonly score: number;
  readonly resume: Resume;
}

/**
 * Ligne 51 : classer les sons d'un projet. Chaque critère est ramené sur 100 :
 * - retention : part moyenne du son jouée ;
 * - reecoutes, votes : rapportés au meilleur son du projet ;
 * - global : moyenne des trois.
 * Égalité : le son placé le plus haut dans le projet passe devant.
 */
export function classer(
  sons: readonly { readonly sonId: IdSon; readonly resume: Resume }[],
  critere: CritereClassement,
): readonly EntreeClassement[] {
  const maxReecoutes = Math.max(0, ...sons.map((son) => son.resume.reecoutes));
  const maxVotes = Math.max(0, ...sons.map((son) => son.resume.votes));
  const scores = sons.map((son, ordre) => {
    const parCritere = {
      retention: son.resume.retentionMoyenne ?? 0,
      reecoutes: maxReecoutes === 0 ? 0 : son.resume.reecoutes / maxReecoutes,
      votes: maxVotes === 0 ? 0 : son.resume.votes / maxVotes,
    };
    const valeur =
      critere === "global"
        ? (parCritere.retention + parCritere.reecoutes + parCritere.votes) / 3
        : parCritere[critere];
    return { ...son, ordre, score: Math.round(valeur * 100) };
  });
  return scores
    .toSorted((a, b) => b.score - a.score || a.ordre - b.ordre)
    .map((son, index) => ({
      rang: index + 1,
      sonId: son.sonId,
      score: son.score,
      resume: son.resume,
    }));
}
