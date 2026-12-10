import { ValeursInvalides } from "../erreurs.js";

import type { Marque } from "./marque.js";

/** Adresse de page : minuscules, chiffres et tirets (contrat, schéma Slug). */
export type Slug = Marque<string, "Slug">;

export const SLUG_LONGUEUR_MIN = 2;
export const SLUG_LONGUEUR_MAX = 40;
const FORME_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export function creerSlug(brut: string, pointeur = "/slug"): Slug {
  if (
    brut.length < SLUG_LONGUEUR_MIN ||
    brut.length > SLUG_LONGUEUR_MAX ||
    !FORME_SLUG.test(brut)
  ) {
    throw ValeursInvalides.surChamp(
      pointeur,
      "L'adresse ne contient que des minuscules, des chiffres et des tirets (2 à 40 caractères).",
    );
  }
  return brut as Slug;
}

/** Marques diacritiques que la décomposition NFD sépare de leur lettre. */
const DIACRITIQUES = /\p{M}/gu;
const HORS_SLUG = /[^a-z0-9]+/gu;
const TIRETS_AUX_BORDS = /^-+|-+$/gu;

/**
 * Propose une adresse lisible à partir d'un nom : « Chloé & Nayan » → « chloe-nayan ».
 * Un nom sans lettre latine (emoji, alphabet non latin) donne `repli`.
 */
export function slugDepuisNom(nom: string, repli: string): Slug {
  const slug = nom
    .normalize("NFD")
    .replaceAll(DIACRITIQUES, "")
    .toLowerCase()
    .replaceAll(HORS_SLUG, "-")
    .replaceAll(TIRETS_AUX_BORDS, "")
    .slice(0, SLUG_LONGUEUR_MAX)
    .replaceAll(TIRETS_AUX_BORDS, "");
  return creerSlug(slug.length >= SLUG_LONGUEUR_MIN ? slug : repli);
}
