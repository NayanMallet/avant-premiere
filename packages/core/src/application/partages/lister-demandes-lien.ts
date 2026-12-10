import { partageDuProprietaire } from "./vues.js";

import type { DemandeLien } from "../../domain/partages/demande-lien.js";
import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotDemandesLien, DepotPartages } from "../ports/depots.js";
import type { GenerateurJetons } from "../ports/services.js";

/** Contrat, ligne 60 (écran 2) : les demandes reçues pour un de mes partages. */
export class ListerDemandesLien {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly demandesLien: DepotDemandesLien;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(identite: Identite, jeton: string, page: Page): Promise<PageDe<DemandeLien>> {
    const partage = await partageDuProprietaire(this.dependances, identite, jeton);
    return this.dependances.demandesLien.listerDuPartage(partage.id, page);
  }
}
