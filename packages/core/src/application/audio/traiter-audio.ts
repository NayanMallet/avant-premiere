import {
  clesStockage,
  conversionTerminee,
  traitementEchoue,
} from "../../domain/versions/version.js";
import { TACHES } from "../taches.js";

import type { Version } from "../../domain/versions/version.js";
import type { DepotVersions } from "../ports/depots.js";
import type {
  FileDeTaches,
  StockageFichiers,
  TacheVersion,
  TraitementAudio,
} from "../ports/services.js";

export const MESSAGE_ECHEC_CONVERSION =
  "Le fichier n'a pas pu être converti. Vérifie qu'il se lit chez toi, puis renvoie-le.";

/** Ce que le worker sait de la tentative en cours (réessais de pg-boss). */
export interface Tentative {
  readonly derniere: boolean;
}

/**
 * Tâche `traiter-audio` (worker) : produit la copie d'écoute AAC de la
 * version, puis demande sa forme d'onde. Idempotente : une version déjà
 * traitée, supprimée ou remplacée entre-temps est laissée telle quelle.
 * Au dernier échec, la version passe en `echec` avec un message.
 */
export class TraiterAudio {
  constructor(
    private readonly dependances: {
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
      readonly traitement: TraitementAudio;
      readonly taches: FileDeTaches;
    },
  ) {}

  async executer(tache: TacheVersion, tentative: Tentative): Promise<void> {
    const version = await this.dependances.versions.trouverParId(tache.versionId);
    if (version?.statut !== "en_traitement" || version.cleOriginal === null) return;
    try {
      await this.convertir(version, version.cleOriginal);
    } catch (erreur) {
      if (!tentative.derniere) throw erreur;
      await this.dependances.versions.enregistrer(
        traitementEchoue(version, MESSAGE_ECHEC_CONVERSION),
      );
      return;
    }
    const actuelle = await this.dependances.versions.trouverParId(version.id);
    // Un nouveau fichier est arrivé pendant la conversion : sa propre tâche le traitera.
    if (actuelle?.cleOriginal !== version.cleOriginal || actuelle.statut !== "en_traitement") {
      return;
    }
    await this.dependances.versions.enregistrer(conversionTerminee(actuelle));
    await this.dependances.taches.publier(TACHES.genererFormeOnde, { versionId: version.id });
  }

  private async convertir(version: Version, cleOriginal: string): Promise<void> {
    const { stockage, traitement } = this.dependances;
    const original = await stockage.telecharger(cleOriginal);
    try {
      const ecoute = await traitement.convertirPourEcoute(original);
      try {
        await stockage.deposer(clesStockage.ecoute(version), ecoute, "audio/mp4");
      } finally {
        await ecoute.supprimer();
      }
    } finally {
      await original.supprimer();
    }
  }
}
