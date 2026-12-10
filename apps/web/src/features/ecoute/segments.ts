import { ProblemeApi } from "@/shared/api/probleme";

import type { Passage } from "./types";

export interface SegmentAEnvoyer {
  readonly numero: number;
  readonly versionId: string;
  readonly passages: readonly Passage[];
  readonly positionMs: number;
}

/**
 * File des segments d'une écoute (ligne 64), envoyés dans l'ordre. Une coupure
 * réseau garde le segment pour plus tard : le renvoi du même numéro n'est
 * jamais compté deux fois (R13). Un refus de l'API l'écarte.
 */
export class FileSegments {
  private attente: SegmentAEnvoyer[] = [];
  private envoi: Promise<void> | undefined;
  private numeroSuivant = 1;

  constructor(private readonly envoyer: (segment: SegmentAEnvoyer) => Promise<void>) {}

  reprendreA(numero: number): void {
    this.numeroSuivant = numero;
  }

  ajouter(segment: Omit<SegmentAEnvoyer, "numero">): void {
    this.attente.push({ ...segment, numero: this.numeroSuivant });
    this.numeroSuivant += 1;
    void this.vider();
  }

  get enAttente(): number {
    return this.attente.length;
  }

  /** Envoie la file ; un appel pendant un envoi attend celui-ci au lieu d'en lancer un second. */
  vider(): Promise<void> {
    this.envoi ??= this.envoyerTout().finally(() => {
      this.envoi = undefined;
    });
    return this.envoi;
  }

  private async envoyerTout(): Promise<void> {
    let segment = this.attente[0];
    while (segment !== undefined && (await this.essayer(segment))) {
      this.attente = this.attente.slice(1);
      segment = this.attente[0];
    }
  }

  /** Vrai si le segment est traité (accepté ou refusé), faux s'il faut réessayer plus tard. */
  private async essayer(segment: SegmentAEnvoyer): Promise<boolean> {
    try {
      await this.envoyer(segment);
      return true;
    } catch (probleme) {
      return !(probleme instanceof ProblemeApi && probleme.statut === 0);
    }
  }
}
