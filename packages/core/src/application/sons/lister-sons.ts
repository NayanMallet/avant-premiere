import { exigerCompte } from "../identite.js";
import { avecPochettes } from "../pochettes.js";

import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotSons, FiltresSons, ResumeSon } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Une ligne de l'écran « Sons » avec l'URL signée de sa pochette. */
export interface VueResumeSon extends ResumeSon {
  readonly pochette: UrlSignee | null;
}

/** Contrat, ligne 30 (écran 6) : mes sons, filtrés et paginés. Jamais ceux d'un autre. */
export class ListerSons {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly stockage: Pick<StockageFichiers, "urlSignee">;
    },
  ) {}

  async executer(
    identite: Identite,
    filtres: FiltresSons,
    page: Page,
  ): Promise<PageDe<VueResumeSon>> {
    const compte = exigerCompte(identite);
    const resultat = await this.dependances.sons.lister(compte.id, filtres, page);
    const elements = await avecPochettes(
      this.dependances.stockage,
      resultat.elements,
      (resume) => resume.son.pochetteCle,
    );
    return { ...resultat, elements };
  }
}
