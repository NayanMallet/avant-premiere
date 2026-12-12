import { and, eq, isNull, lt } from "drizzle-orm";

import { liensConnexion } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { DepotLiensConnexion, IdCompte, LienConnexion } from "@avant-premiere/core";

export class DepotLiensConnexionDrizzle implements DepotLiensConnexion {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(lien: LienConnexion): Promise<void> {
    await this.executeur.insert(liensConnexion).values(lien);
  }

  async trouverParEmpreinte(empreinteJeton: string): Promise<LienConnexion | null> {
    const [ligne] = await this.executeur
      .select()
      .from(liensConnexion)
      .where(eq(liensConnexion.empreinteJeton, empreinteJeton));
    return ligne === undefined ? null : { ...ligne, compteId: ligne.compteId as IdCompte };
  }

  /** R18 : une seule écriture conditionnelle ; la ligne verrouillée départage deux requêtes. */
  async marquerUtilise(empreinteJeton: string, maintenant: Date): Promise<boolean> {
    const lignes = await this.executeur
      .update(liensConnexion)
      .set({ utiliseLe: maintenant })
      .where(
        and(eq(liensConnexion.empreinteJeton, empreinteJeton), isNull(liensConnexion.utiliseLe)),
      )
      .returning({ empreinteJeton: liensConnexion.empreinteJeton });
    return lignes.length === 1;
  }

  async supprimerExpires(avant: Date): Promise<number> {
    const effaces = await this.executeur
      .delete(liensConnexion)
      .where(lt(liensConnexion.expireLe, avant))
      .returning({ empreinteJeton: liensConnexion.empreinteJeton });
    return effaces.length;
  }
}
