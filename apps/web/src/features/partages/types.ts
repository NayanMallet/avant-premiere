import type { components } from "@avant-premiere/contract";

export type Partage = components["schemas"]["Partage"];
export type CreationPartage = components["schemas"]["CreationPartage"];
export type StatutPartage = components["schemas"]["StatutPartage"];

/** Ce qu'un lien partage depuis le studio : un son (écran 4) ou un projet entier (écran 2). */
export interface CibleLien {
  readonly type: "son" | "projet";
  readonly id: string;
}
