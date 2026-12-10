import { exigerCompte } from "../identite.js";

import { vuePartage } from "./vues.js";

import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotPartages, FiltresPartages } from "../ports/depots.js";
import type { AdressesWeb, ChiffreurJetons, Horloge } from "../ports/services.js";
import type { VuePartage } from "./vues.js";

/** Contrat, ligne 56 (écrans 2 et 3) : mes partages, jamais ceux d'un autre. */
export class ListerPartages {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly horloge: Horloge;
      readonly chiffreur: ChiffreurJetons;
      readonly adresses: AdressesWeb;
    },
  ) {}

  async executer(
    identite: Identite,
    filtres: FiltresPartages,
    page: Page,
  ): Promise<PageDe<VuePartage>> {
    const compte = exigerCompte(identite);
    const maintenant = this.dependances.horloge.maintenant();
    const resultat = await this.dependances.partages.lister(compte.id, filtres, maintenant, page);
    return {
      total: resultat.total,
      elements: resultat.elements.map((partage) =>
        vuePartage(this.dependances, partage, maintenant),
      ),
    };
  }
}
