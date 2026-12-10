import {
  PREFERENCES_NOTIFICATIONS_PAR_DEFAUT,
  verifierPreferencesNotifications,
} from "../../domain/preferences/preferences.js";
import { exigerCompte } from "../identite.js";

import type { PreferencesNotifications } from "../../domain/preferences/preferences.js";
import type { Identite } from "../identite.js";
import type { DepotPreferences } from "../ports/depots.js";

/** Contrat, ligne 13 (écran 12) : lire mes préférences de notification. */
export class LirePreferencesNotifications {
  constructor(private readonly dependances: { readonly preferences: DepotPreferences }) {}

  async executer(identite: Identite): Promise<PreferencesNotifications> {
    const compte = exigerCompte(identite);
    return (
      (await this.dependances.preferences.lireNotifications(compte.id)) ??
      PREFERENCES_NOTIFICATIONS_PAR_DEFAUT
    );
  }
}

/** Contrat, ligne 14 (écran 12) : remplacer mes préférences de notification. */
export class RemplacerPreferencesNotifications {
  constructor(private readonly dependances: { readonly preferences: DepotPreferences }) {}

  async executer(
    identite: Identite,
    preferences: PreferencesNotifications,
  ): Promise<PreferencesNotifications> {
    const compte = exigerCompte(identite);
    verifierPreferencesNotifications(preferences);
    await this.dependances.preferences.enregistrerNotifications(compte.id, preferences);
    return preferences;
  }
}
