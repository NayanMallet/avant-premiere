import { verifierOutilsAudio } from "@avant-premiere/infra";

import { construireApplication, LIMITES_FUZZING } from "./application.js";
import { composer } from "./composition.js";
import { lireConfig } from "./config.js";
import { chargerContrat } from "./contrat/contrat.js";
import { configurerJournal } from "./journal.js";

/** Point d'entrée de l'API : configuration, composition, écoute, arrêt propre. */
const config = lireConfig(process.env);
// Sans ffprobe, chaque import échouerait : mieux vaut refuser de démarrer avec un message clair.
await verifierOutilsAudio(["ffprobe"]);
const { casDUsage, sondes, connexion, file } = composer(config);
const application = await construireApplication({
  casDUsage,
  sondes,
  contrat: chargerContrat(),
  originesAutorisees: config.originesAutorisees,
  ...(config.limitesDebit === "fuzzing" ? { limites: LIMITES_FUZZING } : {}),
  derriereProxy: config.environnement === "production",
  journal: configurerJournal(config.niveauJournal),
});

async function arreter(signal: string): Promise<void> {
  application.log.info({ signal }, "arrêt demandé");
  await application.close();
  await file.arreter();
  await connexion.fermer();
}
process.once("SIGTERM", (signal) => void arreter(signal));
process.once("SIGINT", (signal) => void arreter(signal));

// La file publie les tâches de conversion : elle démarre avant la première requête.
await file.demarrer();
await application.listen({ port: config.port, host: config.hote });
