import type { Passage } from "./types";

/**
 * Les intervalles réellement joués (ligne 64), coupés à chaque pause, saut ou
 * changement de version. Le lecteur les envoie par lots toutes les dix secondes.
 */
export class SuiviPassages {
  private debut: number | null = null;
  private passages: Passage[] = [];

  get enCours(): boolean {
    return this.debut !== null;
  }

  demarrer(positionMs: number): void {
    this.debut = Math.round(positionMs);
  }

  arreter(positionMs: number): void {
    const fin = Math.round(positionMs);
    if (this.debut !== null && fin > this.debut) {
      this.passages.push({ debutMs: this.debut, finMs: fin });
    }
    this.debut = null;
  }

  /** Ferme le passage en cours à cette position, le rouvre aussitôt, et rend le lot. */
  couper(positionMs: number): readonly Passage[] {
    if (this.debut !== null) {
      this.arreter(positionMs);
      this.demarrer(positionMs);
    }
    const lot = this.passages;
    this.passages = [];
    return lot;
  }
}
