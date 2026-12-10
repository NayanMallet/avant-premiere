import { modifierCompte } from "../../domain/comptes/compte.js";
import { NonAuthentifie } from "../../domain/erreurs.js";
import { creerPrenom } from "../../domain/valeurs/prenom.js";
import { exigerCompte } from "../identite.js";

import type { Compte, Langue } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";
import type { DepotComptes } from "../ports/depots.js";

export interface DemandeModificationCompte {
  readonly prenom?: string;
  readonly langue?: Langue;
}

/** Contrat, ligne 7 : modifier mon compte (prénom, langue). */
export class ModifierMonCompte {
  constructor(private readonly dependances: { readonly comptes: DepotComptes }) {}

  async executer(identite: Identite, demande: DemandeModificationCompte): Promise<Compte> {
    const { comptes } = this.dependances;
    const compte = await comptes.trouverParId(exigerCompte(identite).id);
    if (compte === null) throw new NonAuthentifie();
    const modifie = modifierCompte(compte, {
      ...(demande.prenom === undefined ? {} : { prenom: creerPrenom(demande.prenom) }),
      ...(demande.langue === undefined ? {} : { langue: demande.langue }),
    });
    await comptes.enregistrer(modifie);
    return modifie;
  }
}
