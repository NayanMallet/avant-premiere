import { PositionHorsDuree, ValeursInvalides } from "../erreurs.js";

import type {
  IdCompte,
  IdEcoute,
  IdInvite,
  IdPartage,
  IdSon,
  IdVersion,
} from "../valeurs/identifiants.js";

/**
 * Une écoute : ouverte par un auditeur connecté ou par un invité, à travers un
 * partage. Pas de lecture sans écoute : c'est elle qui est comptée (ligne 61).
 */
export interface Ecoute {
  readonly id: IdEcoute;
  readonly sonId: IdSon;
  /** La version jouée en ce moment : elle change en pleine écoute (ligne 63). */
  readonly versionId: IdVersion;
  readonly partageId: IdPartage;
  /** Exactement l'un des deux : le compte s'il y a une session, sinon l'invité. */
  readonly compteId: IdCompte | null;
  readonly inviteId: IdInvite | null;
  readonly positionMs: number;
  /** Prochain numéro de segment attendu (le plus grand reçu, plus un). */
  readonly segmentSuivant: number;
  readonly ouverteLe: Date;
}

/** Intervalle réellement joué, coupé à chaque saut, pause ou changement de version. */
export interface Passage {
  readonly debutMs: number;
  readonly finMs: number;
}

/** Un lot de passages, envoyé toutes les dix secondes environ (ligne 64). */
export interface ContenuSegment {
  readonly versionId: IdVersion;
  readonly passages: readonly Passage[];
  readonly positionMs: number;
}

export interface Segment extends ContenuSegment {
  readonly ecouteId: IdEcoute;
  readonly numero: number;
  readonly recuLe: Date;
}

/** R14 : une position tombe dans la durée du son (bornes comprises). */
export function verifierPosition(positionMs: number, dureeMs: number): void {
  if (positionMs < 0 || positionMs > dureeMs) throw new PositionHorsDuree(dureeMs);
}

/** R14 sur chaque passage, et un passage ne finit pas avant d'avoir commencé. */
export function verifierContenuSegment(contenu: ContenuSegment, dureeMs: number): void {
  verifierPosition(contenu.positionMs, dureeMs);
  for (const [index, passage] of contenu.passages.entries()) {
    if (passage.finMs < passage.debutMs) {
      throw ValeursInvalides.surChamp(
        `/passages/${String(index)}/finMs`,
        "Un passage finit après avoir commencé.",
      );
    }
    verifierPosition(passage.debutMs, dureeMs);
    verifierPosition(passage.finMs, dureeMs);
  }
}

/** R13 : un renvoi identique est ignoré ; un contenu différent est un conflit. */
export function memeContenu(a: ContenuSegment, b: ContenuSegment): boolean {
  return (
    a.versionId === b.versionId &&
    a.positionMs === b.positionMs &&
    a.passages.length === b.passages.length &&
    a.passages.every((passage, index) => {
      const autre = b.passages.at(index);
      return autre?.debutMs === passage.debutMs && autre.finMs === passage.finMs;
    })
  );
}
