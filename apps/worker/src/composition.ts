import {
  EffacerComptesEchus,
  EffacerExportsExpires,
  EffacerJetonsPerimes,
  GenererFormeOnde,
  PreparerExport,
  TACHES,
  TACHES_PLANIFIEES,
  TraiterAudio,
} from "@avant-premiere/core";
import {
  adressesWeb,
  ArchiveurZip,
  connecterBase,
  depotsDrizzle,
  fileDeTachesPgBoss,
  HorlogeSysteme,
  MessagerieSmtp,
  StockageS3,
  TraitementFfmpeg,
} from "@avant-premiere/infra";

import type { ConfigWorker } from "./config.js";
import type { Executant, ExecutantExport, ExecutantPlanifie } from "./consommateurs.js";
import type { NomTache, NomTachePlanifiee } from "@avant-premiere/core";
import type { ConnexionBase, FilePgBoss } from "@avant-premiere/infra";

export interface CompositionWorker {
  readonly connexion: ConnexionBase;
  readonly file: FilePgBoss;
  readonly executants: Readonly<Record<NomTache, Executant>>;
  readonly exports: ExecutantExport;
  readonly planifies: Readonly<Record<NomTachePlanifiee, ExecutantPlanifie>>;
}

/** Racine de composition du worker : mêmes adaptateurs que l'API, autres cas d'usage. */
export function composer(config: ConfigWorker): CompositionWorker {
  const connexion = connecterBase({ url: config.urlBase, connexionsMax: config.concurrence + 2 });
  const file = fileDeTachesPgBoss(config.urlBase);
  const horloge = new HorlogeSysteme();
  const dependances = {
    ...depotsDrizzle(connexion.base),
    stockage: new StockageS3(config.stockage, horloge),
    horloge,
    archiveur: new ArchiveurZip(horloge),
    messagerie: new MessagerieSmtp(config.smtp),
    adresses: adressesWeb(config.urlWeb),
    traitement: new TraitementFfmpeg(),
    taches: file,
  };
  return {
    connexion,
    file,
    executants: {
      [TACHES.traiterAudio]: new TraiterAudio(dependances),
      [TACHES.genererFormeOnde]: new GenererFormeOnde(dependances),
    },
    exports: new PreparerExport(dependances),
    planifies: {
      [TACHES_PLANIFIEES.effacerComptesEchus.nom]: new EffacerComptesEchus(dependances),
      [TACHES_PLANIFIEES.effacerExportsExpires.nom]: new EffacerExportsExpires(dependances),
      [TACHES_PLANIFIEES.effacerJetonsPerimes.nom]: new EffacerJetonsPerimes(dependances),
    },
  };
}
