import { ValeursInvalides } from "../erreurs.js";

import type { Marque } from "./marque.js";

export type Prenom = Marque<string, "Prenom">;

export const PRENOM_LONGUEUR_MAX = 50;

/** Caractères de contrôle : jamais dans un nom affiché. */
const CARACTERE_DE_CONTROLE = /\p{Cc}/u;

/** Prénom tel que la personne veut le montrer : 1 à 50 caractères visibles. */
export function creerPrenom(brut: string, pointeur = "/prenom"): Prenom {
  const prenom = brut.trim();
  if (prenom.length === 0 || prenom.length > PRENOM_LONGUEUR_MAX) {
    throw ValeursInvalides.surChamp(
      pointeur,
      `Le prénom compte de 1 à ${String(PRENOM_LONGUEUR_MAX)} caractères.`,
    );
  }
  if (CARACTERE_DE_CONTROLE.test(prenom)) {
    throw ValeursInvalides.surChamp(pointeur, "Le prénom contient un caractère interdit.");
  }
  return prenom as Prenom;
}
