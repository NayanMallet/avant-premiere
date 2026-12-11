import { versionDuProprietaire } from "../sons/acces.js";
import { detaillerVersion } from "../sons/vues.js";

import type { IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers } from "../ports/services.js";
import type { VersionDetaillee } from "../sons/vues.js";

/** Contrat, ligne 40 (écran 9) : renommer une version (« Mix 2 · voix devant »). */
export class ModifierVersion {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
    },
  ) {}

  async executer(identite: Identite, id: IdVersion, libelle: string): Promise<VersionDetaillee> {
    const { version, son } = await versionDuProprietaire(this.dependances, identite, id);
    const renommee = { ...version, libelle: libelle.trim() };
    await this.dependances.versions.enregistrer(renommee);
    return detaillerVersion(this.dependances.stockage, renommee, son, true);
  }
}
