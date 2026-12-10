import { DepotArtistesDrizzle } from "./artistes.js";
import { DepotComptesDrizzle } from "./comptes.js";
import { DepotInvitesDrizzle } from "./invites.js";
import { DepotLiensConnexionDrizzle } from "./liens-connexion.js";
import { DepotPartagesDrizzle } from "./partages.js";
import { DepotSessionsDrizzle } from "./sessions.js";
import { DepotSonsDrizzle } from "./sons.js";
import { DepotVersionsDrizzle } from "./versions.js";

import type { Base, Executeur } from "../base/client.js";
import type { Depots, UniteDeTravail } from "@avant-premiere/core";

/** Les dépôts Drizzle, liés à la base ou à une transaction. */
export function depotsDrizzle(executeur: Executeur): Depots {
  return {
    comptes: new DepotComptesDrizzle(executeur),
    sessions: new DepotSessionsDrizzle(executeur),
    liensConnexion: new DepotLiensConnexionDrizzle(executeur),
    invites: new DepotInvitesDrizzle(executeur),
    partages: new DepotPartagesDrizzle(executeur),
    artistes: new DepotArtistesDrizzle(executeur),
    sons: new DepotSonsDrizzle(executeur),
    versions: new DepotVersionsDrizzle(executeur),
  };
}

/** Une transaction PostgreSQL par unité de travail : tout est validé, ou rien. */
export class UniteDeTravailDrizzle implements UniteDeTravail {
  constructor(private readonly base: Base) {}

  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T> {
    return this.base.transaction((transaction) => travail(depotsDrizzle(transaction)));
  }
}
