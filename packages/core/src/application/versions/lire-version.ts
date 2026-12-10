import { versionDuProprietaire } from "../sons/acces.js";
import { detaillerVersion } from "../sons/vues.js";

import type { IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers } from "../ports/services.js";
import type { VersionDetaillee } from "../sons/vues.js";

/** Contrat, ligne 39 : le client l'interroge pendant le traitement (écrans 7 et 9). */
export class LireVersion {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
    },
  ) {}

  async executer(identite: Identite, id: IdVersion): Promise<VersionDetaillee> {
    const { version, son } = await versionDuProprietaire(this.dependances, identite, id);
    return detaillerVersion(this.dependances.stockage, version, son);
  }
}
