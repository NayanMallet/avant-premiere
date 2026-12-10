import {
  PREFERENCES_PAR_DEFAUT,
  verifierPreferences,
} from "../../domain/preferences/preferences.js";
import { exigerCompte } from "../identite.js";

import type { Preferences } from "../../domain/preferences/preferences.js";
import type { IdCompte } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotPreferences } from "../ports/depots.js";

/** Les préférences enregistrées, ou celles par défaut si l'artiste n'a rien réglé. */
export async function preferencesDe(
  depot: DepotPreferences,
  compteId: IdCompte,
): Promise<Preferences> {
  return (await depot.lire(compteId)) ?? PREFERENCES_PAR_DEFAUT;
}

/**
 * Contrat, ligne 11 (écrans 4, 8 et 12) : lire mes préférences. Le contrat ne
 * prévoit pas de 403 : tout compte connecté a les siennes, seul l'artiste
 * s'en sert (écart M6a).
 */
export class LirePreferences {
  constructor(private readonly dependances: { readonly preferences: DepotPreferences }) {}

  async executer(identite: Identite): Promise<Preferences> {
    const compte = exigerCompte(identite);
    return preferencesDe(this.dependances.preferences, compte.id);
  }
}

/**
 * Contrat, ligne 12 (écran 12) : remplacer mes préférences. Elles deviennent
 * les valeurs par défaut des nouveaux sons (ligne 29) et des nouveaux liens
 * (ligne 55).
 */
export class RemplacerPreferences {
  constructor(private readonly dependances: { readonly preferences: DepotPreferences }) {}

  async executer(identite: Identite, preferences: Preferences): Promise<Preferences> {
    const artiste = exigerCompte(identite);
    verifierPreferences(preferences);
    await this.dependances.preferences.enregistrer(artiste.id, preferences);
    return preferences;
  }
}
