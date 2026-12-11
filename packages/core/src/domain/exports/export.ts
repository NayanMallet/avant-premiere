import type { IdCompte, IdExport } from "../valeurs/identifiants.js";

/** Ligne 18 : l'archive reste téléchargeable 7 jours, puis elle est effacée. */
export const DUREE_EXPORT_MS = 7 * 24 * 60 * 60 * 1000;

export type StatutExport = "en_preparation" | "pret" | "expire";

/**
 * Ligne 17 (R17, droit à la portabilité) : une archive des données de la
 * personne, préparée hors de la requête par le worker.
 */
export interface Export {
  readonly id: IdExport;
  readonly compteId: IdCompte;
  readonly demandeLe: Date;
  /** Posé quand l'archive est déposée dans le stockage. */
  readonly preteLe: Date | null;
  readonly expireLe: Date | null;
}

export function statutExport(exportation: Export, maintenant: Date): StatutExport {
  if (exportation.preteLe === null || exportation.expireLe === null) return "en_preparation";
  return exportation.expireLe.getTime() <= maintenant.getTime() ? "expire" : "pret";
}

export function marquerPret(exportation: Export, maintenant: Date): Export {
  return {
    ...exportation,
    preteLe: maintenant,
    expireLe: new Date(maintenant.getTime() + DUREE_EXPORT_MS),
  };
}

export const clesStockageExport = {
  dossier: (id: IdExport): string => `exports/${id}/`,
  archive: (id: IdExport): string => `exports/${id}/avant-premiere-${id}.zip`,
};
