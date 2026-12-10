import { sonDuProprietaire } from "../sons/acces.js";

import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotProjets, DepotSons, ProjetDuSon } from "../ports/depots.js";

/** Contrat, ligne 35 (écran 6) : un son peut être dans plusieurs projets à la fois. */
export class ListerProjetsDuSon {
  constructor(
    private readonly dependances: { readonly sons: DepotSons; readonly projets: DepotProjets },
  ) {}

  async executer(identite: Identite, id: IdSon): Promise<readonly ProjetDuSon[]> {
    const son = await sonDuProprietaire(this.dependances.sons, identite, id);
    return await this.dependances.projets.projetsDuSon(son.id);
  }
}
