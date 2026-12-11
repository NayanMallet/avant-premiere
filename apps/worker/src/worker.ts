import { TACHE_EXPORT } from "@avant-premiere/core";
import { REGLAGES_FILES, sansParametresSql, verifierOutilsAudio } from "@avant-premiere/infra";
import { pino, stdSerializers } from "pino";

import { composer } from "./composition.js";
import { lireConfig } from "./config.js";
import {
  consommateur,
  consommateurExport,
  consommateurPlanifie,
  NOMS_TACHES,
} from "./consommateurs.js";

/** Point d'entrée du worker : configuration, composition, consommation, arrêt propre. */
const config = lireConfig(process.env);
// Sans ffmpeg ni ffprobe, toutes les conversions échoueraient : refus de démarrer, message clair.
await verifierOutilsAudio();
// Une erreur SQL de Drizzle recopie les valeurs de la requête : elles restent hors du journal.
const journal = pino({
  level: config.niveauJournal,
  serializers: {
    err: (erreur: Error) => {
      const serialisee = stdSerializers.err(erreur);
      return {
        ...serialisee,
        message: sansParametresSql(serialisee.message),
        stack: sansParametresSql(serialisee.stack),
      };
    },
  },
});
const { connexion, file, executants, exports, planifies } = composer(config);

await file.demarrer();
file.boss.on("error", (erreur: unknown) => {
  journal.error({ err: erreur }, "erreur de la file");
});
for (const nom of NOMS_TACHES) {
  await file.boss.work(
    nom,
    { localConcurrency: config.concurrence },
    consommateur(nom, executants[nom], REGLAGES_FILES.retryLimit, journal),
  );
}
await file.boss.work(TACHE_EXPORT, consommateurExport(exports, journal));
for (const [nom, executant] of Object.entries(planifies)) {
  await file.boss.work(nom, consommateurPlanifie(nom, executant, journal));
}
journal.info(
  { files: [...NOMS_TACHES, TACHE_EXPORT], planifiees: Object.keys(planifies) },
  "worker prêt",
);

async function arreter(signal: string): Promise<void> {
  journal.info({ signal }, "arrêt demandé : fin des tâches en cours");
  await file.arreter();
  await connexion.fermer();
}
process.once("SIGTERM", (signal) => void arreter(signal));
process.once("SIGINT", (signal) => void arreter(signal));
