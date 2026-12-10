import { TACHE_EXPORT, TACHES, TACHES_PLANIFIEES } from "@avant-premiere/core";
import { PgBoss } from "pg-boss";

import type { FileDeTaches, NomTache, TacheExport, TacheVersion } from "@avant-premiere/core";

/** Réglages communs des files : réessais espacés, délai maximal, rétention bornée. */
export const REGLAGES_FILES = {
  /**
   * « stately » : au plus une tâche en attente et une en cours par clé (la
   * version). Un fichier renvoyé pendant une conversion est retraité ensuite.
   */
  policy: "stately",
  /** 3 essais en plus du premier, avec une attente qui double à chaque fois. */
  retryLimit: 3,
  retryDelay: 30,
  retryBackoff: true,
  /** Au-delà, la tâche est considérée bloquée et réessayée (ffmpeg a son propre délai). */
  expireInSeconds: 15 * 60,
  /** Une tâche terminée reste 7 jours, pour l'enquête (supervision, bloc 4). */
  deleteAfterSeconds: 7 * 24 * 60 * 60,
} as const;

export interface FilePgBoss extends FileDeTaches {
  readonly boss: PgBoss;
  demarrer(): Promise<void>;
  arreter(): Promise<void>;
  joignable(): Promise<boolean>;
}

/**
 * File de tâches sur PostgreSQL (pg-boss) : pas de Redis à opérer, et les
 * tâches survivent à un redémarrage (ADR 0011). Une seule tâche en attente
 * par version et par nom (singletonKey) : un double envoi ne double rien.
 */
export function fileDeTachesPgBoss(urlBase: string): FilePgBoss {
  const boss = new PgBoss({ connectionString: urlBase, schema: "pgboss" });
  let demarre = false;
  return {
    boss,
    async demarrer() {
      await boss.start();
      for (const nom of Object.values(TACHES)) await boss.createQueue(nom, REGLAGES_FILES);
      await boss.createQueue(TACHE_EXPORT, REGLAGES_FILES);
      // « exclusive » : une seule en attente ou en cours ; le cron tourne en UTC.
      for (const { nom, cron } of Object.values(TACHES_PLANIFIEES)) {
        await boss.createQueue(nom, { ...REGLAGES_FILES, policy: "exclusive" });
        await boss.schedule(nom, cron, {}, { tz: "UTC" });
      }
      demarre = true;
    },
    async arreter() {
      if (demarre) await boss.stop({ graceful: true });
    },
    async publier(nom: NomTache, donnees: TacheVersion) {
      await boss.send(nom, { ...donnees }, { singletonKey: donnees.versionId });
    },
    async publierExport(donnees: TacheExport) {
      await boss.send(TACHE_EXPORT, { ...donnees }, { singletonKey: donnees.exportId });
    },
    async joignable() {
      try {
        return demarre && (await boss.getQueue(TACHES.traiterAudio)) !== null;
      } catch {
        return false;
      }
    },
  };
}
