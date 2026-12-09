import { LienExpire, RessourceIntrouvable } from "../../domain/erreurs.js";
import { etatLienConnexion } from "../../domain/sessions/lien-connexion.js";

import { demarrerSession } from "./demarrer-session.js";

import type { DepotComptes, DepotLiensConnexion } from "../ports/depots.js";
import type { DependancesSession, SessionOuverte } from "./demarrer-session.js";

export interface DemandeUtilisationLien {
  readonly jeton: string;
  readonly jetonSessionActuel?: string;
}

/** Contrat, ligne 4 : échanger un lien de connexion contre une session (R18). */
export class UtiliserLienConnexion {
  constructor(
    private readonly dependances: DependancesSession & {
      readonly comptes: DepotComptes;
      readonly liensConnexion: DepotLiensConnexion;
    },
  ) {}

  async executer(demande: DemandeUtilisationLien): Promise<SessionOuverte> {
    const { comptes, liensConnexion, horloge, jetons } = this.dependances;
    const empreinte = jetons.empreinte(demande.jeton);
    const lien = await liensConnexion.trouverParEmpreinte(empreinte);
    if (lien === null) throw new RessourceIntrouvable();

    const maintenant = horloge.maintenant();
    if (etatLienConnexion(lien, maintenant) !== "utilisable") throw new LienExpire();
    // Écriture conditionnelle : si deux requêtes arrivent ensemble, une seule gagne.
    if (!(await liensConnexion.marquerUtilise(empreinte, maintenant))) throw new LienExpire();

    const compte = await comptes.trouverParId(lien.compteId);
    if (compte === null) throw new RessourceIntrouvable();
    return demarrerSession(this.dependances, compte, demande.jetonSessionActuel);
  }
}
