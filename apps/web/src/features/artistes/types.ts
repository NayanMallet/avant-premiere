import type { components } from "@avant-premiere/contract";

export type Artiste = components["schemas"]["Artiste"];
export type ModificationArtiste = components["schemas"]["ModificationArtiste"];
export type SonPublic = components["schemas"]["SonPublic"];
export type LienExterne = components["schemas"]["LienExterne"];

/** « Voir ma page comme » (écran 11) : moi, ou un visiteur sans lien. */
export type PointDeVue = "moi" | "visiteur";
