import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { accesAuSon, exigerLecture } from "../avis/acces.js";
import { detaillerVersion } from "../sons/vues.js";

import type { IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type {
  DepotInvites,
  DepotPartages,
  DepotProjets,
  DepotSons,
  DepotVersions,
} from "../ports/depots.js";
import type { Horloge, StockageFichiers } from "../ports/services.js";
import type { VersionDetaillee } from "../sons/vues.js";

/**
 * Contrat, ligne 39 : le client l'interroge pendant le traitement (écrans 7
 * et 9), et le lecteur d'un proche y lit la forme d'onde (écran 1, écart M5k).
 * Un proche ne voit que les versions prêtes d'un son que son lien lui ouvre ;
 * pour le reste, 404 (R11).
 */
export class LireVersion {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly partages: DepotPartages;
      readonly invites: DepotInvites;
      readonly projets: DepotProjets;
      readonly horloge: Horloge;
      readonly stockage: StockageFichiers;
    },
  ) {}

  async executer(identite: Identite, id: IdVersion): Promise<VersionDetaillee> {
    const version = await this.dependances.versions.trouverParId(id);
    if (version === null) throw new RessourceIntrouvable();
    const maintenant = this.dependances.horloge.maintenant();
    const acces = await accesAuSon(this.dependances, identite, version.sonId, maintenant);
    exigerLecture(acces, maintenant);
    if (!acces.proprietaire && version.statut !== "pret") throw new RessourceIntrouvable();
    return detaillerVersion(this.dependances.stockage, version, acces.son, acces.proprietaire);
  }
}
