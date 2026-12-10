import { NonAuthentifie } from "../../domain/erreurs.js";
import { exigerCompte } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";
import type { DepotComptes } from "../ports/depots.js";

/** Contrat, ligne 6 : lire mon compte. */
export class LireMonCompte {
  constructor(private readonly dependances: { readonly comptes: DepotComptes }) {}

  async executer(identite: Identite): Promise<Compte> {
    const compte = await this.dependances.comptes.trouverParId(exigerCompte(identite).id);
    if (compte === null) throw new NonAuthentifie();
    return compte;
  }
}
