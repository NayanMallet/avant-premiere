import { clesStockage } from "../../domain/versions/version.js";

import { sonDuProprietaire } from "./acces.js";

import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons } from "../ports/depots.js";
import type { StockageFichiers } from "../ports/services.js";

/**
 * Contrat, ligne 33 : supprime le son et tout ce qui en dépend (versions,
 * partages, commentaires, statistiques : cascade en base), puis ses fichiers.
 * La base passe d'abord : un fichier orphelin n'est lisible par personne
 * (bucket privé), un son sans fichier serait cassé.
 */
export class SupprimerSon {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly stockage: StockageFichiers;
    },
  ) {}

  async executer(identite: Identite, id: IdSon): Promise<void> {
    const son = await sonDuProprietaire(this.dependances.sons, identite, id);
    await this.dependances.sons.supprimer(son.id);
    await this.dependances.stockage.supprimerDossier(clesStockage.dossierSon(son.id));
  }
}
