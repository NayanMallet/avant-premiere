import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { trierVersions } from "../../domain/versions/version.js";

import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Son } from "../../domain/sons/son.js";
import type { StatutTraitement, Version } from "../../domain/versions/version.js";
import type { DepotArtistes, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Un son tel que le présente l'API (ligne 31) : ses versions, son artiste, sa pochette. */
export interface SonDetaille {
  readonly son: Son;
  readonly artiste: ProfilArtiste;
  /** La principale en tête, puis l'ordre choisi. */
  readonly versions: readonly Version[];
  /** Statut et durée du son = ceux de sa version principale. */
  readonly statut: StatutTraitement;
  readonly dureeMs: number | null;
  readonly pochette: UrlSignee | null;
}

export interface DependancesVues {
  readonly artistes: DepotArtistes;
  readonly versions: DepotVersions;
  readonly stockage: StockageFichiers;
}

export function principaleDe(son: Son, versions: readonly Version[]): Version {
  const principale = versions.find((version) => version.id === son.versionPrincipaleId);
  // Invariant : la principale ne peut pas être supprimée (ligne 41).
  if (principale === undefined) throw new RessourceIntrouvable();
  return principale;
}

export async function detaillerSon(dependances: DependancesVues, son: Son): Promise<SonDetaille> {
  const [artiste, versions] = await Promise.all([
    dependances.artistes.trouverParCompte(son.artisteId),
    dependances.versions.listerDuSon(son.id),
  ]);
  if (artiste === null) throw new RessourceIntrouvable();
  const principale = principaleDe(son, versions);
  return {
    son,
    artiste,
    versions: trierVersions(versions, son.versionPrincipaleId),
    statut: principale.statut,
    dureeMs: principale.dureeMs,
    pochette:
      son.pochetteCle === null ? null : await dependances.stockage.urlSignee(son.pochetteCle),
  };
}

/** Une version et l'URL signée de sa forme d'onde, quand le worker l'a calculée. */
export interface VersionDetaillee {
  readonly version: Version;
  readonly principale: boolean;
  readonly formeOnde: UrlSignee | null;
  /**
   * Le fichier d'écoute, pour l'artiste seul (écran 3, mini-lecteur du studio) :
   * un proche passe toujours par une écoute comptée (lignes 61 à 64, R10).
   */
  readonly ecoute: UrlSignee | null;
}

export async function detaillerVersion(
  stockage: StockageFichiers,
  version: Version,
  son: Son,
  proprietaire: boolean,
): Promise<VersionDetaillee> {
  const [formeOnde, ecoute] = await Promise.all([
    version.cleFormeOnde === null ? null : stockage.urlSignee(version.cleFormeOnde),
    proprietaire && version.cleEcoute !== null ? stockage.urlSignee(version.cleEcoute) : null,
  ]);
  return { version, principale: version.id === son.versionPrincipaleId, formeOnde, ecoute };
}
