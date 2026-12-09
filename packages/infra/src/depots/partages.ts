import { eq } from "drizzle-orm";

import { comptes, partages } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { AccesPartage, DepotPartages, IdCompte, IdPartage } from "@avant-premiere/core";
import type { SQL } from "drizzle-orm";

export class DepotPartagesDrizzle implements DepotPartages {
  constructor(private readonly executeur: Executeur) {}

  trouverParEmpreinte(empreinteJeton: string): Promise<AccesPartage | null> {
    return this.trouver(eq(partages.empreinteJeton, empreinteJeton));
  }

  trouverParId(id: IdPartage): Promise<AccesPartage | null> {
    return this.trouver(eq(partages.id, id));
  }

  private async trouver(condition: SQL): Promise<AccesPartage | null> {
    const [ligne] = await this.executeur
      .select({
        id: partages.id,
        artisteId: partages.artisteId,
        // Le nom de scène arrive avec le profil d'artiste (M6) : d'ici là, le prénom du compte.
        nomSceneArtiste: comptes.prenom,
        expireLe: partages.expireLe,
        revoqueLe: partages.revoqueLe,
        ecoutesMax: partages.ecoutesMax,
        ecoutesUtilisees: partages.ecoutesUtilisees,
        anonymatAutorise: partages.anonymatAutorise,
      })
      .from(partages)
      .innerJoin(comptes, eq(comptes.id, partages.artisteId))
      .where(condition);
    if (ligne === undefined) return null;
    return { ...ligne, id: ligne.id as IdPartage, artisteId: ligne.artisteId as IdCompte };
  }
}
