import { ValeursInvalides } from "../erreurs.js";

import type { Marque } from "./marque.js";

/** Mot de passe en clair, validé : il ne quitte le cas d'usage que haché. */
export type MotDePasse = Marque<string, "MotDePasse">;

/** Recommandation ANSSI et OWASP ASVS 2.1.1 pour un mot de passe seul facteur. */
export const MOT_DE_PASSE_LONGUEUR_MIN = 12;
/** Borne haute : évite de faire hacher des mégaoctets à argon2 (OWASP API4). */
export const MOT_DE_PASSE_LONGUEUR_MAX = 128;

export function creerMotDePasse(brut: string, pointeur = "/motDePasse"): MotDePasse {
  // Compte les caractères Unicode, pas les unités UTF-16 : « é » ou « 🎵 » valent 1.
  const longueur = Array.from(brut).length;
  if (longueur < MOT_DE_PASSE_LONGUEUR_MIN || longueur > MOT_DE_PASSE_LONGUEUR_MAX) {
    throw ValeursInvalides.surChamp(
      pointeur,
      `Le mot de passe compte de ${String(MOT_DE_PASSE_LONGUEUR_MIN)} à ${String(MOT_DE_PASSE_LONGUEUR_MAX)} caractères.`,
    );
  }
  return brut as MotDePasse;
}
