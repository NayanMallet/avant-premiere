import { ExportEnCours } from "@avant-premiere/core";
import { and, eq, isNotNull, isNull, lte } from "drizzle-orm";

import { violeUnicite } from "../base/erreurs-pg.js";
import { exports } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { DepotExports, Export, IdCompte, IdExport } from "@avant-premiere/core";

type Ligne = typeof exports.$inferSelect;

function versExport(ligne: Ligne): Export {
  return { ...ligne, id: ligne.id as IdExport, compteId: ligne.compteId as IdCompte };
}

export class DepotExportsDrizzle implements DepotExports {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(exportation: Export): Promise<void> {
    try {
      await this.executeur.insert(exports).values(exportation);
    } catch (erreur) {
      if (violeUnicite(erreur, "exports_un_en_preparation")) throw new ExportEnCours();
      throw erreur;
    }
  }

  async trouverParId(id: IdExport): Promise<Export | null> {
    const [ligne] = await this.executeur.select().from(exports).where(eq(exports.id, id));
    return ligne === undefined ? null : versExport(ligne);
  }

  async enregistrer(exportation: Export): Promise<void> {
    await this.executeur
      .update(exports)
      .set({ preteLe: exportation.preteLe, expireLe: exportation.expireLe })
      .where(eq(exports.id, exportation.id));
  }

  async enPreparation(compteId: IdCompte): Promise<Export | null> {
    const [ligne] = await this.executeur
      .select()
      .from(exports)
      .where(and(eq(exports.compteId, compteId), isNull(exports.preteLe)));
    return ligne === undefined ? null : versExport(ligne);
  }

  async listerExpires(maintenant: Date): Promise<readonly Export[]> {
    const lignes = await this.executeur
      .select()
      .from(exports)
      .where(and(isNotNull(exports.expireLe), lte(exports.expireLe, maintenant)));
    return lignes.map(versExport);
  }

  async supprimer(id: IdExport): Promise<void> {
    await this.executeur.delete(exports).where(eq(exports.id, id));
  }

  async listerIdsDuCompte(compteId: IdCompte): Promise<readonly IdExport[]> {
    const lignes = await this.executeur
      .select({ id: exports.id })
      .from(exports)
      .where(eq(exports.compteId, compteId));
    return lignes.map((ligne) => ligne.id as IdExport);
  }
}
