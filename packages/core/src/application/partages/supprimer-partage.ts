import { PartageEncoreValide, PartageInconnu } from "../../domain/erreurs.js";
import { etatPartage } from "../../domain/partages/partage.js";
import { exigerCompte } from "../identite.js";

import { partageDuProprietaire } from "./vues.js";

import type { Identite } from "../identite.js";
import type { DepotPartages } from "../ports/depots.js";
import type { GenerateurJetons, Horloge } from "../ports/services.js";

/**
 * Contrat, ligne 87 (écran 4, ajout v1.2) : l'artiste retire de sa liste un
 * lien qui ne donne plus accès. Suppression logique (ADR 0027) : la ligne reste,
 * avec les écoutes, commentaires et votes qu'elle a apportés aux statistiques,
 * et le proche qui rouvre le lien reçoit toujours le même 410.
 */
export class SupprimerPartage {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(identite: Identite, jeton: string): Promise<void> {
    exigerCompte(identite);
    const partage = await partageDuProprietaire(this.dependances, identite, jeton);
    const maintenant = this.dependances.horloge.maintenant();
    // Un lien encore ouvert se coupe d'abord (ligne 58) : supprimer ne doit pas
    // fermer par surprise l'accès d'un proche.
    if (etatPartage(partage, maintenant) === "valide") throw new PartageEncoreValide();
    // Écriture conditionnelle : deux suppressions simultanées n'en font qu'une.
    if (!(await this.dependances.partages.masquer(partage.id, maintenant))) {
      throw new PartageInconnu();
    }
  }
}
