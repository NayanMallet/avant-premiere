import { tracklist } from "../../domain/projets/projet.js";

import type { Projet } from "../../domain/projets/projet.js";
import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { DepotProjets } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Un projet tel que le présente l'API (ligne 45) : sa tracklist et sa pochette. */
export interface ProjetDetaille {
  readonly projet: Projet;
  readonly tracklist: readonly IdSon[];
  readonly pochette: UrlSignee | null;
}

export interface DependancesVuesProjet {
  readonly projets: DepotProjets;
  readonly stockage: StockageFichiers;
}

export async function detaillerProjet(
  dependances: DependancesVuesProjet,
  projet: Projet,
): Promise<ProjetDetaille> {
  const sons = await dependances.projets.listerSons(projet.id);
  return {
    projet,
    tracklist: tracklist(sons),
    pochette:
      projet.pochetteCle === null ? null : await dependances.stockage.urlSignee(projet.pochetteCle),
  };
}
