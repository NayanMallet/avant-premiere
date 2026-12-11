import { ValeursInvalides } from "../erreurs.js";
import { slugDepuisNom } from "../valeurs/slug.js";

import type { IdCompte } from "../valeurs/identifiants.js";
import type { Slug } from "../valeurs/slug.js";

/** Un lien vers un réseau de l'artiste (contrat : LienExterne, en https). */
export interface LienExterne {
  readonly libelle: string;
  readonly url: string;
}

/** Ce que l'artiste complète à l'écran 11 ; vide à la création du compte. */
export interface DetailsProfil {
  readonly ville: string | null;
  readonly genres: readonly string[];
  readonly bio: string | null;
  readonly liens: readonly LienExterne[];
  readonly photoCle: string | null;
  readonly banniereCle: string | null;
}

export const DETAILS_PROFIL_VIDES: DetailsProfil = {
  ville: null,
  genres: [],
  bio: null,
  liens: [],
  photoCle: null,
  banniereCle: null,
};

/**
 * Profil public d'un artiste : son nom de scène et l'adresse de sa page
 * (`/a/:slug`). Créé avec le compte ; complété à l'écran 11 (jalon M6).
 */
export interface ProfilArtiste extends DetailsProfil {
  readonly compteId: IdCompte;
  readonly slug: Slug;
  readonly nomScene: string;
  readonly creeLe: Date;
}

/** Ce qui suffit pour créer un profil : le reste démarre vide. */
export type NouveauProfil = Pick<ProfilArtiste, "compteId" | "nomScene" | "creeLe">;

/** Ligne 26 : ce que l'artiste peut changer (jamais les images, qui ont leurs routes). */
export type ModificationProfil = Partial<
  Pick<ProfilArtiste, "nomScene" | "slug" | "ville" | "genres" | "bio" | "liens">
>;

/** R20 : 5 genres et 5 liens au plus, bio de 300 caractères. */
export const LIMITES_PROFIL = { genres: 5, liens: 5, bio: 300 } as const;

/**
 * Règles du profil que le schéma exprime aussi, revérifiées par le cœur (il
 * ne dépend pas de l'API) : nom non vide, limites R20, genres sans doublon,
 * liens en https.
 */
export function verifierProfil(profil: ProfilArtiste): void {
  if (profil.nomScene.trim().length === 0) {
    throw ValeursInvalides.surChamp("/nomScene", "Ton nom d'artiste est obligatoire.");
  }
  if (profil.genres.length > LIMITES_PROFIL.genres) {
    throw ValeursInvalides.surChamp("/genres", "5 genres au plus.");
  }
  const enMinuscules = profil.genres.map((genre) => genre.toLowerCase());
  if (new Set(enMinuscules).size !== enMinuscules.length) {
    throw ValeursInvalides.surChamp("/genres", "Chaque genre ne compte qu'une fois.");
  }
  if (profil.bio !== null && profil.bio.length > LIMITES_PROFIL.bio) {
    throw ValeursInvalides.surChamp("/bio", "300 caractères au plus.");
  }
  if (profil.liens.length > LIMITES_PROFIL.liens) {
    throw ValeursInvalides.surChamp("/liens", "5 liens au plus.");
  }
  const index = profil.liens.findIndex((lien) => !lien.url.startsWith("https://"));
  if (index !== -1) {
    throw ValeursInvalides.surChamp(
      `/liens/${String(index)}/url`,
      "Adresse incomplète, par exemple https://instagram.com/ton-nom.",
    );
  }
}

/** Les images du profil, rangées à part des sons dans le stockage. */
export const clesStockageArtiste = {
  dossier: (compteId: IdCompte): string => `artistes/${compteId}/`,
  photo: (compteId: IdCompte): string => `artistes/${compteId}/photo`,
  banniere: (compteId: IdCompte): string => `artistes/${compteId}/banniere`,
};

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
