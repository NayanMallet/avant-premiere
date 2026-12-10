import { clesStockage, verifierSuppression } from "../../domain/versions/version.js";
import { versionDuProprietaire } from "../sons/acces.js";

import type { IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers } from "../ports/services.js";

/**
 * Contrat, ligne 41 (écran 9) : supprimer une version, jamais la dernière ni
 * la principale. Les sondages qui la comparent se ferment (jalon M4).
 */
export class SupprimerVersion {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
    },
  ) {}

  async executer(identite: Identite, id: IdVersion): Promise<void> {
    const { versions, stockage } = this.dependances;
    const { version, son } = await versionDuProprietaire(this.dependances, identite, id);
    const versionsDuSon = await versions.listerDuSon(son.id);
    verifierSuppression(version, son.versionPrincipaleId, versionsDuSon.length);
    await versions.supprimer(version.id);
    await stockage.supprimerDossier(`${clesStockage.dossierSon(son.id)}versions/${version.id}/`);
  }
}
