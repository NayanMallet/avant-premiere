import { TACHES } from "@avant-premiere/core";

import type { NomTache, TacheExport, TacheVersion, Tentative } from "@avant-premiere/core";

/** Ce que le worker sait d'une tâche reçue de la file (sous-ensemble d'un job pg-boss). */
export interface TacheRecue {
  readonly id: string;
  readonly data: unknown;
  /** Nombre de réessais déjà faits (0 au premier essai). */
  readonly retryCount: number;
}

export interface Executant {
  executer(tache: TacheVersion, tentative: Tentative): Promise<void>;
}

export interface Journal {
  info(objet: object, message: string): void;
  error(objet: object, message: string): void;
}

const ID_VERSION = /^v_[0-7][0-9a-hjkmnp-tv-z]{25}$/u;
const ID_EXPORT = /^x_[0-7][0-9a-hjkmnp-tv-z]{25}$/u;

/** Les données d'une tâche viennent de la base : vérifiées avant usage. */
export function lireTache(donnees: unknown): TacheVersion | null {
  if (typeof donnees !== "object" || donnees === null || !("versionId" in donnees)) return null;
  const { versionId } = donnees;
  if (typeof versionId !== "string" || !ID_VERSION.test(versionId)) return null;
  return { versionId: versionId as TacheVersion["versionId"] };
}

/**
 * Adapte une tâche de la file à son cas d'usage : la dernière tentative est
 * signalée (le cas d'usage enregistre alors l'échec au lieu de relancer), une
 * tâche aux données invalides est écartée sans réessai.
 */
export function consommateur(
  nom: NomTache,
  executant: Executant,
  reessaisMax: number,
  journal: Journal,
): (taches: readonly TacheRecue[]) => Promise<void> {
  return async (taches) => {
    for (const tache of taches) {
      const donnees = lireTache(tache.data);
      if (donnees === null) {
        journal.error({ tache: tache.id, nom }, "tâche ignorée : données invalides");
        continue;
      }
      const debut = Date.now();
      await executant.executer(donnees, { derniere: tache.retryCount >= reessaisMax });
      journal.info(
        { tache: tache.id, nom, versionId: donnees.versionId, dureeMs: Date.now() - debut },
        "tâche terminée",
      );
    }
  };
}

export function lireTacheExport(donnees: unknown): TacheExport | null {
  if (typeof donnees !== "object" || donnees === null || !("exportId" in donnees)) return null;
  const { exportId } = donnees;
  if (typeof exportId !== "string" || !ID_EXPORT.test(exportId)) return null;
  return { exportId: exportId as TacheExport["exportId"] };
}

export interface ExecutantExport {
  executer(tache: TacheExport): Promise<void>;
}

/** La préparation d'un export (ligne 17) : rejouable, pg-boss réessaie en cas d'erreur. */
export function consommateurExport(
  executant: ExecutantExport,
  journal: Journal,
): (taches: readonly TacheRecue[]) => Promise<void> {
  return async (taches) => {
    for (const tache of taches) {
      const donnees = lireTacheExport(tache.data);
      if (donnees === null) {
        journal.error(
          { tache: tache.id, nom: "preparer-export" },
          "tâche ignorée : données invalides",
        );
        continue;
      }
      const debut = Date.now();
      await executant.executer(donnees);
      journal.info(
        { tache: tache.id, exportId: donnees.exportId, dureeMs: Date.now() - debut },
        "export préparé",
      );
    }
  };
}

export const NOMS_TACHES: readonly NomTache[] = Object.values(TACHES);

export interface ExecutantPlanifie {
  /** Rend le nombre d'éléments traités, pour le journal. */
  executer(): Promise<number>;
}

/** Une tâche planifiée : pas de données, seulement un compte rendu dans le journal. */
export function consommateurPlanifie(
  nom: string,
  executant: ExecutantPlanifie,
  journal: Journal,
): () => Promise<void> {
  return async () => {
    const debut = Date.now();
    const traites = await executant.executer();
    journal.info({ nom, traites, dureeMs: Date.now() - debut }, "tâche planifiée terminée");
  };
}
