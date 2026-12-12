import { and, eq, isNull, lt } from "drizzle-orm";

import { confirmationsEmail } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  ConfirmationEmail,
  DepotConfirmationsEmail,
  Email,
  IdCompte,
} from "@avant-premiere/core";

export class DepotConfirmationsEmailDrizzle implements DepotConfirmationsEmail {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(confirmation: ConfirmationEmail): Promise<void> {
    await this.executeur.insert(confirmationsEmail).values(confirmation);
  }

  async trouverParEmpreinte(empreinteJeton: string): Promise<ConfirmationEmail | null> {
    const [ligne] = await this.executeur
      .select()
      .from(confirmationsEmail)
      .where(eq(confirmationsEmail.empreinteJeton, empreinteJeton));
    if (ligne === undefined) return null;
    return {
      ...ligne,
      compteId: ligne.compteId as IdCompte,
      nouvelEmail: ligne.nouvelEmail as Email,
    };
  }

  /** R18 : une seule écriture conditionnelle, comme pour les liens de connexion. */
  async marquerUtilisee(empreinteJeton: string, maintenant: Date): Promise<boolean> {
    const lignes = await this.executeur
      .update(confirmationsEmail)
      .set({ utiliseLe: maintenant })
      .where(
        and(
          eq(confirmationsEmail.empreinteJeton, empreinteJeton),
          isNull(confirmationsEmail.utiliseLe),
        ),
      )
      .returning({ empreinteJeton: confirmationsEmail.empreinteJeton });
    return lignes.length === 1;
  }

  async supprimerExpirees(avant: Date): Promise<number> {
    const effacees = await this.executeur
      .delete(confirmationsEmail)
      .where(lt(confirmationsEmail.expireLe, avant))
      .returning({ empreinteJeton: confirmationsEmail.empreinteJeton });
    return effacees.length;
  }
}
