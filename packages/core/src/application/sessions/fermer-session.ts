import { exigerCompte } from "../identite.js";

import type { Identite } from "../identite.js";
import type { DepotSessions } from "../ports/depots.js";

/** Contrat, ligne 5 : se déconnecter. */
export class FermerSession {
  constructor(private readonly dependances: { readonly sessions: DepotSessions }) {}

  async executer(identite: Identite): Promise<void> {
    const compte = exigerCompte(identite);
    await this.dependances.sessions.supprimer(compte.sessionId);
  }
}
