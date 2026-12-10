import { trierVersions } from "../../domain/versions/version.js";
import { sonDuProprietaire } from "../sons/acces.js";

import type { Son } from "../../domain/sons/son.js";
import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Version } from "../../domain/versions/version.js";
import type { Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";

export interface VersionsDuSon {
  readonly son: Son;
  /** La principale en tête, puis l'ordre choisi par l'artiste. */
  readonly versions: readonly Version[];
}

/** Contrat, ligne 36 : le menu des versions du lecteur (écrans 1 et 9). */
export class ListerVersions {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
    },
  ) {}

  async executer(identite: Identite, sonId: IdSon): Promise<VersionsDuSon> {
    const son = await sonDuProprietaire(this.dependances.sons, identite, sonId);
    const versions = await this.dependances.versions.listerDuSon(son.id);
    return { son, versions: trierVersions(versions, son.versionPrincipaleId) };
  }
}
