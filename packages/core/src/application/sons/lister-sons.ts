import { exigerCompte } from "../identite.js";

import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotSons, FiltresSons, ResumeSon } from "../ports/depots.js";

/** Contrat, ligne 30 (écran 6) : mes sons, filtrés et paginés. Jamais ceux d'un autre. */
export class ListerSons {
  constructor(private readonly dependances: { readonly sons: DepotSons }) {}

  async executer(identite: Identite, filtres: FiltresSons, page: Page): Promise<PageDe<ResumeSon>> {
    const compte = exigerCompte(identite);
    return await this.dependances.sons.lister(compte.id, filtres, page);
  }
}
