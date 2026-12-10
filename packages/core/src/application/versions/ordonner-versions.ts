import { ordonnerVersions, trierVersions } from "../../domain/versions/version.js";
import { sonDuProprietaire } from "../sons/acces.js";

import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons, UniteDeTravail } from "../ports/depots.js";
import type { VersionsDuSon } from "./lister-versions.js";

/** Contrat, ligne 42 (écran 9) : l'ordre des versions, liste complète sans doublon. */
export class OrdonnerVersions {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly uniteDeTravail: UniteDeTravail;
    },
  ) {}

  async executer(
    identite: Identite,
    sonId: IdSon,
    ordre: readonly IdVersion[],
  ): Promise<VersionsDuSon> {
    const son = await sonDuProprietaire(this.dependances.sons, identite, sonId);
    const versions = await this.dependances.uniteDeTravail.executer(async (depots) => {
      const ordonnees = ordonnerVersions(await depots.versions.listerDuSon(son.id), ordre);
      for (const version of ordonnees) await depots.versions.enregistrer(version);
      return ordonnees;
    });
    return { son, versions: trierVersions(versions, son.versionPrincipaleId) };
  }
}
