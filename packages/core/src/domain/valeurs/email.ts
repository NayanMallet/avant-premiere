import { ValeursInvalides } from "../erreurs.js";

import type { Marque } from "./marque.js";

export type Email = Marque<string, "Email">;

/** RFC 5321 : 254 caractères au plus pour une adresse utilisable. */
export const EMAIL_LONGUEUR_MAX = 254;

/** Une partie locale, un @, un domaine qui contient au moins un point. */
const FORME_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

/**
 * Adresse e-mail normalisée (espaces retirés, minuscules) : deux écritures de la
 * même adresse désignent le même compte.
 */
export function creerEmail(brute: string, pointeur = "/email"): Email {
  const email = brute.trim().toLowerCase();
  if (email.length > EMAIL_LONGUEUR_MAX || !FORME_EMAIL.test(email)) {
    throw ValeursInvalides.surChamp(pointeur, "Adresse invalide, par exemple prenom@exemple.fr.");
  }
  return email as Email;
}
