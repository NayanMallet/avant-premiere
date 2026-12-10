import { GenererFormeOnde, TACHES, TraiterAudio } from "@avant-premiere/core";
import {
  connecterBase,
  depotsDrizzle,
  fileDeTachesPgBoss,
  HorlogeSysteme,
  StockageS3,
  TraitementFfmpeg,
} from "@avant-premiere/infra";

import type { ConfigWorker } from "./config.js";
import type { Executant } from "./consommateurs.js";
import type { NomTache } from "@avant-premiere/core";
import type { ConnexionBase, FilePgBoss } from "@avant-premiere/infra";

export interface CompositionWorker {
  readonly connexion: ConnexionBase;
  readonly file: FilePgBoss;
  readonly executants: Readonly<Record<NomTache, Executant>>;
}

/** Racine de composition du worker : mêmes adaptateurs que l'API, autres cas d'usage. */
export function composer(config: ConfigWorker): CompositionWorker {
  const connexion = connecterBase({ url: config.urlBase, connexionsMax: config.concurrence + 2 });
  const file = fileDeTachesPgBoss(config.urlBase);
  const dependances = {
    ...depotsDrizzle(connexion.base),
    stockage: new StockageS3(config.stockage, new HorlogeSysteme()),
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
  };
}
