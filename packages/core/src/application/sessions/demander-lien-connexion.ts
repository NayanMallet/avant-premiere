import { creerEmail } from "../../domain/valeurs/email.js";

import { envoyerLienConnexion } from "./envoyer-lien-connexion.js";

import type { DepotComptes } from "../ports/depots.js";
import type { DependancesLienConnexion } from "./envoyer-lien-connexion.js";

/**
 * Contrat, ligne 3 : demander un lien de connexion. La réponse est la même que
 * l'adresse existe ou non : le cas d'usage ne renvoie rien.
 */
export class DemanderLienConnexion {
  constructor(
    private readonly dependances: DependancesLienConnexion & { readonly comptes: DepotComptes },
  ) {}

  async executer(demande: { readonly email: string }): Promise<void> {
    const compte = await this.dependances.comptes.trouverParEmail(creerEmail(demande.email));
    if (compte === null) return;
    await envoyerLienConnexion(this.dependances, compte);
  }
}
