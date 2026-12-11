import { eq } from "drizzle-orm";

import { preferences as table } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotPreferences,
  IdCompte,
  Preferences,
  PreferencesNotifications,
} from "@avant-premiere/core";

/** Une ligne par compte, créée à la première écriture (« upsert »). */
export class DepotPreferencesDrizzle implements DepotPreferences {
  constructor(private readonly executeur: Executeur) {}

  async lire(compteId: IdCompte): Promise<Preferences | null> {
    return (await this.ligne(compteId))?.preferences ?? null;
  }

  async enregistrer(compteId: IdCompte, preferences: Preferences): Promise<void> {
    await this.executeur
      .insert(table)
      .values({ compteId, preferences })
      .onConflictDoUpdate({ target: table.compteId, set: { preferences } });
  }

  async lireNotifications(compteId: IdCompte): Promise<PreferencesNotifications | null> {
    return (await this.ligne(compteId))?.notifications ?? null;
  }

  async enregistrerNotifications(
    compteId: IdCompte,
    notifications: PreferencesNotifications,
  ): Promise<void> {
    await this.executeur
      .insert(table)
      .values({ compteId, notifications })
      .onConflictDoUpdate({ target: table.compteId, set: { notifications } });
  }

  private async ligne(compteId: IdCompte) {
    const [ligne] = await this.executeur.select().from(table).where(eq(table.compteId, compteId));
    return ligne;
  }
}
