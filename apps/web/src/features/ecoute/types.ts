import type { components } from "@avant-premiere/contract";

export type PartageOuvert = components["schemas"]["PartageOuvert"];
export type CibleSon = components["schemas"]["CibleSon"];
export type CibleProjet = components["schemas"]["CibleProjet"];
export type SonPartage = components["schemas"]["SonPartage"];
export type Ecoute = components["schemas"]["Ecoute"];
export type Passage = components["schemas"]["Passage"];
export type SuiviPartage = components["schemas"]["SuiviPartage"];
export type SuiviSon = components["schemas"]["SuiviSon"];
export type Sondage = components["schemas"]["Sondage"];
export type Reprise = NonNullable<SuiviSon["reprise"]>;

/** « Reprendre » sur l'écran 16 : le son à relancer et où. */
export interface Depart {
  readonly sonId: string;
  readonly reprise: Reprise | null;
}

/** Ce que donne l'ouverture d'un lien : la cible, ou pourquoi il ne mène plus à rien. */
export type EtatLien =
  | { readonly etat: "ouvert"; readonly partage: PartageOuvert }
  | { readonly etat: "indisponible"; readonly slug: SlugIndisponible; readonly nomScene: string }
  | { readonly etat: "inconnu" };

export type SlugIndisponible = "partage-expire" | "partage-revoque" | "ecoutes-max-atteint";

/** Ce que le lecteur prête aux avis : le moment écouté et de quoi y ramener la lecture. */
export interface PorteeLecteur {
  readonly positionMs: number;
  readonly versionId: string;
  readonly chercher: (positionMs: number) => void;
  readonly changerVersion: (versionId: string) => void;
}

/** La même portée, avec le lien ouvert : de quoi monter les avis sous le lecteur. */
export interface PorteeAvis extends PorteeLecteur {
  readonly jeton: string;
  readonly partage: PartageOuvert;
  readonly son: CibleSon;
}
