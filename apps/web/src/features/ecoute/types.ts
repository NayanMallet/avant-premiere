import type { components } from "@avant-premiere/contract";

export type PartageOuvert = components["schemas"]["PartageOuvert"];
export type CibleSon = components["schemas"]["CibleSon"];
export type Ecoute = components["schemas"]["Ecoute"];
export type Passage = components["schemas"]["Passage"];

/** Ce que donne l'ouverture d'un lien : la cible, ou pourquoi il ne mène plus à rien. */
export type EtatLien =
  | { readonly etat: "ouvert"; readonly partage: PartageOuvert }
  | { readonly etat: "indisponible"; readonly slug: SlugIndisponible; readonly nomScene: string }
  | { readonly etat: "inconnu" };

export type SlugIndisponible = "partage-expire" | "partage-revoque" | "ecoutes-max-atteint";
