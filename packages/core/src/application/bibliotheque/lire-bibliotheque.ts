import { exigerCompte } from "../identite.js";

import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotEcoutes, ElementBibliotheque, TriBibliotheque } from "../ports/depots.js";

/**
 * Contrat, ligne 16 (écran 16, « Reprendre ») : les sons que la personne
 * connectée a écoutés, avec la version et la position de sa dernière
 * écoute. Les écoutes faites comme invité comptent dès que l'invité est
 * rattaché au compte.
 */
export class LireBibliotheque {
  constructor(private readonly dependances: { readonly ecoutes: DepotEcoutes }) {}

  async executer(
    identite: Identite,
    tri: TriBibliotheque,
    page: Page,
  ): Promise<PageDe<ElementBibliotheque>> {
    const compte = exigerCompte(identite);
    return this.dependances.ecoutes.bibliotheque(compte.id, tri, page);
  }
}
