import { sonDuProprietaire } from "./acces.js";
import { detaillerSon } from "./vues.js";

import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons } from "../ports/depots.js";
import type { DependancesVues, SonDetaille } from "./vues.js";

/**
 * Contrat, ligne 31 : un son et ses versions. En M2, seul son artiste y a
 * accès ; les invités d'un partage s'ajoutent avec le jalon M3.
 */
export class LireSon {
  constructor(private readonly dependances: DependancesVues & { readonly sons: DepotSons }) {}

  async executer(identite: Identite, id: IdSon): Promise<SonDetaille> {
    const son = await sonDuProprietaire(this.dependances.sons, identite, id);
    return detaillerSon(this.dependances, son);
  }
}
