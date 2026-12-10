import type { components } from "@avant-premiere/contract";

export type PartageOuvert = components["schemas"]["PartageOuvert"];
export type CibleSon = components["schemas"]["CibleSon"];
export type Invite = components["schemas"]["Invite"];
export type Commentaire = components["schemas"]["Commentaire"];
export type ListeCommentaires = components["schemas"]["ListeCommentaires"];
export type OptionSondage = components["schemas"]["OptionSondage"];

/** Comment un proche apparaît auprès de l'artiste : jamais présélectionné (R15). */
export type ChoixIdentite = "prenom" | "anonyme";
