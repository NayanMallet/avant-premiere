import { PartageEncoreValide } from "../../domain/erreurs.js";
import { etatPartage } from "../../domain/partages/partage.js";
import { creerEmail } from "../../domain/valeurs/email.js";
import { creerPrenom } from "../../domain/valeurs/prenom.js";

import { partageDuJeton } from "./vues.js";

import type { DemandeLien } from "../../domain/partages/demande-lien.js";
import type { DepotDemandesLien, DepotPartages } from "../ports/depots.js";
import type { GenerateurIds, GenerateurJetons, Horloge } from "../ports/services.js";

export interface DemandeNouveauLien {
  readonly prenom: string;
  readonly email: string;
}

/**
 * Contrat, ligne 59 (écran 13) : un proche dont le lien ne donne plus accès
 * demande un nouveau lien (R16). Jamais pour un lien inconnu, jamais pour un
 * lien encore valide.
 */
export class DemanderNouveauLien {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly demandesLien: DepotDemandesLien;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(jeton: string, demande: DemandeNouveauLien): Promise<DemandeLien> {
    const { demandesLien, horloge, ids } = this.dependances;
    const partage = await partageDuJeton(this.dependances, jeton);
    const maintenant = horloge.maintenant();
    if (etatPartage(partage, maintenant) === "valide") throw new PartageEncoreValide();
    const demandeLien: DemandeLien = {
      id: ids.generer("demande"),
      partageId: partage.id,
      prenom: creerPrenom(demande.prenom),
      email: creerEmail(demande.email),
      demandeeLe: maintenant,
    };
    await demandesLien.ajouter(demandeLien);
    return demandeLien;
  }
}
