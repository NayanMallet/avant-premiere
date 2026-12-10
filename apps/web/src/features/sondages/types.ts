import type { components } from "@avant-premiere/contract";

type StatutSondage = components["schemas"]["StatutSondage"];
export type CreationSondage = components["schemas"]["CreationSondage"];
export type OptionSondage = components["schemas"]["OptionSondage"];
export type SondageResume = components["schemas"]["SondageResume"];

/** Le filtre de l'écran 14 : tous, ou un seul statut. */
export type FiltreSondages = StatutSondage | "tous";

/** Une option en cours de saisie dans « Nouveau sondage » : une version ou un extrait (m:ss). */
export interface BrouillonOption {
  readonly cle: number;
  type: "version" | "extrait";
  sonId: string;
  versionId: string;
  /** Le libellé de la version choisie, repris tel quel dans le sondage. */
  libelleVersion: string;
  debut: string;
  fin: string;
}
