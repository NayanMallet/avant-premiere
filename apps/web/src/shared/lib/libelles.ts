import type { components } from "@avant-premiere/contract";

type Genre = components["schemas"]["Genre"];
type Visibilite = components["schemas"]["Visibilite"];

/** Libellés partagés par les sons et les projets (écrans 8, 9 et 10). */
export const LIBELLES_VISIBILITE: Readonly<
  Record<Visibilite, { readonly libelle: string; readonly description: string }>
> = {
  privee: { libelle: "Privé", description: "Seuls tes proches, par un lien de partage." },
  publique: { libelle: "Public", description: "Sur ta page d'artiste, pour tout le monde." },
  programmee: { libelle: "Programmé", description: "Public à la date et l'heure choisies." },
};

export const LIBELLES_GENRE: Readonly<Record<Genre, string>> = {
  rap: "Rap",
  rnb: "R&B",
  pop_urbaine: "Pop urbaine",
  electro: "Électro",
  lofi: "Lo-fi",
  afro: "Afro",
  chanson: "Chanson",
  rock: "Rock",
  autre: "Autre",
};
