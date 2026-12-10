import { calculerFormeOnde, FREQUENCE_FORME_ONDE } from "../../domain/audio/forme-onde.js";
import { clesStockage, formeOndeCalculee } from "../../domain/versions/version.js";

import type { DepotVersions } from "../ports/depots.js";
import type { StockageFichiers, TacheVersion, TraitementAudio } from "../ports/services.js";
import type { Tentative } from "./traiter-audio.js";

/**
 * Tâche `generer-forme-onde` (worker) : calcule la forme d'onde depuis le
 * fichier original et la range en JSON. La version se joue déjà : un échec
 * définitif laisse simplement `formeOndeUrl` à null.
 */
export class GenererFormeOnde {
  constructor(
    private readonly dependances: {
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
      readonly traitement: TraitementAudio;
    },
  ) {}

  async executer(tache: TacheVersion, tentative: Tentative): Promise<void> {
    const { versions, stockage, traitement } = this.dependances;
    const version = await versions.trouverParId(tache.versionId);
    if (version?.statut !== "pret" || version.cleOriginal === null) return;
    if (version.cleFormeOnde !== null) return;

    try {
      const original = await stockage.telecharger(version.cleOriginal);
      try {
        const echantillons = await traitement.echantillonsMono(original, FREQUENCE_FORME_ONDE);
        const json = JSON.stringify(calculerFormeOnde(echantillons, FREQUENCE_FORME_ONDE));
        await stockage.deposerOctets(
          clesStockage.formeOnde(version),
          new TextEncoder().encode(json),
          "application/json",
        );
      } finally {
        await original.supprimer();
      }
    } catch (erreur) {
      if (tentative.derniere) return;
      throw erreur;
    }
    const actuelle = await versions.trouverParId(version.id);
    if (actuelle?.cleOriginal !== version.cleOriginal) return;
    await versions.enregistrer(formeOndeCalculee(actuelle));
  }
}
