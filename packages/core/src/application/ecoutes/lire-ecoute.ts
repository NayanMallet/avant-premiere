import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";

import { ecouteDe, estJouable, vueEcoute } from "./acces.js";

import type { IdEcoute } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotEcoutes, DepotPartages, DepotVersions } from "../ports/depots.js";
import type { Horloge, StockageFichiers } from "../ports/services.js";
import type { VueEcoute } from "./acces.js";

/**
 * Contrat, ligne 62 : une nouvelle URL signée après une longue pause. Un lien
 * révoqué ou expiré coupe aussi l'écoute en cours (R10) ; un lien épuisé non,
 * puisque cette écoute est déjà comptée.
 */
export class LireEcoute {
  constructor(
    private readonly dependances: {
      readonly ecoutes: DepotEcoutes;
      readonly partages: DepotPartages;
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(identite: Identite, id: IdEcoute): Promise<VueEcoute> {
    const { ecoutes, partages, versions, stockage, horloge } = this.dependances;
    const ecoute = await ecouteDe(ecoutes, identite, id);
    const partage = await partages.trouverParId(ecoute.partageId);
    if (partage === null) throw new RessourceIntrouvable();
    exigerPartageAccessible(partage, horloge.maintenant(), { epuiseAccepte: true });
    const version = await versions.trouverParId(ecoute.versionId);
    // La version jouée a pu être supprimée depuis : l'écoute n'a plus rien à lire.
    if (!estJouable(version, ecoute.sonId)) throw new RessourceIntrouvable();
    return vueEcoute(stockage, ecoute, version.cleEcoute);
  }
}
