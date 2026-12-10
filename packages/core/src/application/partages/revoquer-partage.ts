import { PartageDejaRevoque } from "../../domain/erreurs.js";
import { normaliserMotif } from "../../domain/partages/partage.js";

import { partageDuProprietaire } from "./vues.js";

import type { Identite } from "../identite.js";
import type { DepotPartages } from "../ports/depots.js";
import type { GenerateurJetons, Horloge } from "../ports/services.js";

export interface Revocation {
  readonly jeton: string;
  readonly revoqueLe: Date;
  readonly motif: string | null;
}

/**
 * Contrat, ligne 58 (écran 4) : l'action métier devient une ressource. La trace
 * reste : c'est elle qui permet de répondre 410 plutôt que 404 au proche.
 */
export class RevoquerPartage {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(identite: Identite, jeton: string, motif?: string): Promise<Revocation> {
    const partage = await partageDuProprietaire(this.dependances, identite, jeton);
    const motifNormalise = normaliserMotif(motif);
    const revoqueLe = this.dependances.horloge.maintenant();
    // Écriture conditionnelle : deux révocations simultanées n'en font qu'une.
    if (!(await this.dependances.partages.revoquer(partage.id, revoqueLe, motifNormalise))) {
      throw new PartageDejaRevoque();
    }
    return { jeton, revoqueLe, motif: motifNormalise };
  }
}
