import { CHAMPS_MASQUES, construireApplication } from "./application.js";
import { composer } from "./composition.js";
import { lireConfig } from "./config.js";
import { chargerContrat } from "./contrat/contrat.js";

/** Point d'entrée de l'API : configuration, composition, écoute, arrêt propre. */
const config = lireConfig(process.env);
const { casDUsage, sondes, connexion } = composer(config);
const application = await construireApplication({
  casDUsage,
  sondes,
  contrat: chargerContrat(),
  originesAutorisees: config.originesAutorisees,
  derriereProxy: config.environnement === "production",
  journal: { level: config.niveauJournal, redact: CHAMPS_MASQUES },
});

async function arreter(signal: string): Promise<void> {
  application.log.info({ signal }, "arrêt demandé");
  await application.close();
  await connexion.fermer();
}
process.once("SIGTERM", (signal) => void arreter(signal));
process.once("SIGINT", (signal) => void arreter(signal));

await application.listen({ port: config.port, host: config.hote });
