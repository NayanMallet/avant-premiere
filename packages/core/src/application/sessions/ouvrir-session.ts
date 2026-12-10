import { IdentifiantsInvalides } from "../../domain/erreurs.js";
import { creerEmail } from "../../domain/valeurs/email.js";

import { demarrerSession } from "./demarrer-session.js";

import type { DepotComptes } from "../ports/depots.js";
import type { HacheurMotDePasse } from "../ports/services.js";
import type { DependancesSession, SessionOuverte } from "./demarrer-session.js";

export interface DemandeOuvertureSession {
  readonly email: string;
  readonly motDePasse: string;
  readonly jetonSessionActuel?: string;
}

/** Contrat, ligne 2 : se connecter avec un mot de passe. */
export class OuvrirSession {
  constructor(
    private readonly dependances: DependancesSession & {
      readonly comptes: DepotComptes;
      readonly hacheur: HacheurMotDePasse;
    },
  ) {}

  async executer(demande: DemandeOuvertureSession): Promise<SessionOuverte> {
    const { comptes, hacheur } = this.dependances;
    const compte = await comptes.trouverParEmail(creerEmail(demande.email));
    const empreinte = compte?.motDePasseHache ?? null;
    if (compte === null || empreinte === null) {
      // Même coût et même message qu'un mauvais mot de passe : rien ne dit si l'adresse existe.
      await hacheur.verifierFactice(demande.motDePasse);
      throw new IdentifiantsInvalides();
    }
    if (!(await hacheur.verifier(demande.motDePasse, empreinte))) {
      throw new IdentifiantsInvalides();
    }
    return demarrerSession(this.dependances, compte, demande.jetonSessionActuel);
  }
}
