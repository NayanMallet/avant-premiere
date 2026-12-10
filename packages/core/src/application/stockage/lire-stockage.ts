import { clesStockageProjet } from "../../domain/projets/projet.js";
import { mesurerStockage } from "../../domain/stockage/stockage.js";
import { clesStockage } from "../../domain/versions/version.js";
import { exigerCompte } from "../identite.js";

import type { UtilisationStockage } from "../../domain/stockage/stockage.js";
import type { Identite } from "../identite.js";
import type { DepotProjets, DepotSons } from "../ports/depots.js";
import type { StockageFichiers } from "../ports/services.js";

/**
 * Contrat, ligne 15 (écrans 7 et 12) : l'espace occupé par les fichiers de
 * l'artiste, mesuré dans le stockage objet lui-même (ADR 0021) : rien à
 * tenir à jour en base, la jauge ne peut pas dériver. Un compte sans son
 * (auditeur) voit une jauge vide : le contrat ne prévoit pas de 403.
 */
export class LireStockage {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly projets: DepotProjets;
      readonly stockage: StockageFichiers;
    },
  ) {}

  async executer(identite: Identite): Promise<UtilisationStockage> {
    const compte = exigerCompte(identite);
    const { sons, projets, stockage } = this.dependances;
    const dossiers = [
      ...(await sons.listerIds(compte.id)).map((id) => clesStockage.dossierSon(id)),
      ...(await projets.listerIds(compte.id)).map((id) => clesStockageProjet.pochette(id)),
    ];
    const mesures = await Promise.all(dossiers.map((prefixe) => stockage.mesurer(prefixe)));
    return mesurerStockage(mesures.flat());
  }
}
