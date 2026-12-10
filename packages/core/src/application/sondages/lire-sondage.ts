import { accesAuSondage, exigerAction } from "../avis/acces.js";

import { vueSondage } from "./vues.js";

import type { IdSondage } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotInvites, DepotPartages, DepotSondages, DepotVotes } from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";
import type { VueSondage } from "./vues.js";

export interface DependancesSondage {
  readonly sondages: DepotSondages;
  readonly votes: DepotVotes;
  readonly partages: DepotPartages;
  readonly invites: DepotInvites;
  readonly horloge: Horloge;
}

/**
 * Contrat, ligne 70 (écrans 1, 5 et 14) : la question et ses options, pour
 * l'artiste ou pour un proche dont le partage propose ce sondage.
 */
export class LireSondage {
  constructor(private readonly dependances: DependancesSondage) {}

  async executer(identite: Identite, id: IdSondage): Promise<VueSondage> {
    const maintenant = this.dependances.horloge.maintenant();
    const acces = await accesAuSondage(this.dependances, identite, id, maintenant);
    exigerAction(acces, maintenant);
    return vueSondage(this.dependances.votes, acces, identite, maintenant);
  }
}
