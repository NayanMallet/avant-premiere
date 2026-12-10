import { slugDepuisNom } from "../valeurs/slug.js";

import type { IdCompte } from "../valeurs/identifiants.js";
import type { Slug } from "../valeurs/slug.js";

/**
 * Profil public d'un artiste : son nom de scène et l'adresse de sa page
 * (`/a/:slug`). Créé avec le compte ; complété à l'écran 11 (jalon M6).
 */
export interface ProfilArtiste {
  readonly compteId: IdCompte;
  readonly slug: Slug;
  readonly nomScene: string;
  readonly creeLe: Date;
}

/** Longueur du suffixe tiré de l'identifiant quand l'adresse voulue est prise. */
const LONGUEUR_SUFFIXE_COURT = 4;
const LONGUEUR_SUFFIXE_LONG = 10;

/**
 * Adresses à essayer dans l'ordre pour un nouveau profil : le nom seul, puis
 * avec un suffixe tiré de l'identifiant du compte (unique, donc la dernière
 * proposition est toujours libre).
 */
export function adressesCandidates(compteId: IdCompte, nomScene: string): readonly Slug[] {
  const aleatoire = compteId.slice(compteId.indexOf("_") + 1);
  const base = slugDepuisNom(nomScene, "artiste");
  const avecSuffixe = (longueur: number): Slug =>
    slugDepuisNom(
      `${base.slice(0, SLUG_BASE_MAX - longueur)}-${aleatoire.slice(-longueur)}`,
      "artiste",
    );
  return [base, avecSuffixe(LONGUEUR_SUFFIXE_COURT), avecSuffixe(LONGUEUR_SUFFIXE_LONG)];
}

/** Place laissée au suffixe et au tiret dans les 40 caractères d'une adresse. */
const SLUG_BASE_MAX = 39;
