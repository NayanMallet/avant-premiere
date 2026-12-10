import type { components } from "@avant-premiere/contract";

export type Projet = components["schemas"]["Projet"];
export type ProjetResume = components["schemas"]["ProjetResume"];
export type CreationProjet = components["schemas"]["CreationProjet"];
export type SonDuProjet = components["schemas"]["SonDuProjet"];
export type Decision = components["schemas"]["Decision"];
export type TypeProjet = components["schemas"]["TypeProjet"];
export type CritereClassement = components["schemas"]["CritereClassement"];
export type Classement = components["schemas"]["Classement"];
export type StatistiquesProjet = components["schemas"]["StatistiquesProjet"];

/** Un son de la liste en cours d'édition (écran 10). */
export interface EntreeTracklist {
  readonly sonId: string;
  readonly titre: string;
  decision: Decision;
}
