import { DepotArtistesDrizzle } from "./artistes.js";
import { DepotCommentairesDrizzle } from "./commentaires.js";
import { DepotComptesDrizzle } from "./comptes.js";
import { DepotConfirmationsEmailDrizzle } from "./confirmations-email.js";
import { DepotEcoutesDrizzle, DepotSegmentsDrizzle } from "./ecoutes.js";
import { DepotExportsDrizzle } from "./exports.js";
import { DepotInvitesDrizzle } from "./invites.js";
import { DepotLiensConnexionDrizzle } from "./liens-connexion.js";
import { DepotDemandesLienDrizzle, DepotPartagesDrizzle } from "./partages.js";
import { DepotPreferencesDrizzle } from "./preferences.js";
import { DepotProjetsDrizzle } from "./projets.js";
import { DepotSessionsDrizzle } from "./sessions.js";
import { DepotSondagesDrizzle, DepotVotesDrizzle } from "./sondages.js";
import { DepotSonsDrizzle } from "./sons.js";
import { DepotStatistiquesDrizzle } from "./statistiques.js";
import { DepotVersionsDrizzle } from "./versions.js";

import type { Base, Executeur } from "../base/client.js";
import type { Depots, UniteDeTravail } from "@avant-premiere/core";

/** Les dépôts Drizzle, liés à la base ou à une transaction. */
export function depotsDrizzle(executeur: Executeur): Depots {
  return {
    comptes: new DepotComptesDrizzle(executeur),
    sessions: new DepotSessionsDrizzle(executeur),
    liensConnexion: new DepotLiensConnexionDrizzle(executeur),
    confirmationsEmail: new DepotConfirmationsEmailDrizzle(executeur),
    invites: new DepotInvitesDrizzle(executeur),
    partages: new DepotPartagesDrizzle(executeur),
    demandesLien: new DepotDemandesLienDrizzle(executeur),
    ecoutes: new DepotEcoutesDrizzle(executeur),
    segments: new DepotSegmentsDrizzle(executeur),
    artistes: new DepotArtistesDrizzle(executeur),
    sons: new DepotSonsDrizzle(executeur),
    versions: new DepotVersionsDrizzle(executeur),
    commentaires: new DepotCommentairesDrizzle(executeur),
    sondages: new DepotSondagesDrizzle(executeur),
    votes: new DepotVotesDrizzle(executeur),
    projets: new DepotProjetsDrizzle(executeur),
    statistiques: new DepotStatistiquesDrizzle(executeur),
    preferences: new DepotPreferencesDrizzle(executeur),
    exports: new DepotExportsDrizzle(executeur),
  };
}

/** Une transaction PostgreSQL par unité de travail : tout est validé, ou rien. */
export class UniteDeTravailDrizzle implements UniteDeTravail {
  constructor(private readonly base: Base) {}

  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T> {
    return this.base.transaction((transaction) => travail(depotsDrizzle(transaction)));
  }
}
