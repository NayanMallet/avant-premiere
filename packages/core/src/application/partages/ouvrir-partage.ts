import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";
import { trierVersions } from "../../domain/versions/version.js";
import { principaleDe } from "../sons/vues.js";

import { partageDuJeton } from "./vues.js";

import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Partage } from "../../domain/partages/partage.js";
import type { Son } from "../../domain/sons/son.js";
import type { Version } from "../../domain/versions/version.js";
import type { DepotArtistes, DepotPartages, DepotSons, DepotVersions } from "../ports/depots.js";
import type { GenerateurJetons, Horloge } from "../ports/services.js";

/** Ce qu'un proche voit en ouvrant le lien (PartageOuvert). */
export interface VuePartageOuvert {
  readonly partage: Partage;
  readonly artiste: ProfilArtiste;
  readonly son: Son;
  /** Durée de la version principale. */
  readonly dureeMs: number;
  /** Les versions prêtes, la principale en tête : celles entre lesquelles on bascule. */
  readonly versions: readonly Version[];
}

/**
 * Contrat, ligne 57 (écrans 1 et 13) : la cible d'un lien, ou le 410 qui dit
 * pourquoi il ne donne plus accès (R10). Un GET ne compte aucune écoute.
 */
export class OuvrirPartage {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly artistes: DepotArtistes;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(jeton: string): Promise<VuePartageOuvert> {
    const { sons, versions, artistes, horloge } = this.dependances;
    const partage = await partageDuJeton(this.dependances, jeton);
    exigerPartageAccessible(partage, horloge.maintenant());

    const [son, artiste] = await Promise.all([
      sons.trouverParId(partage.cible.id),
      artistes.trouverParCompte(partage.artisteId),
    ]);
    // Un son supprimé emporte ses partages (cascade) : ce cas ne se produit qu'en pleine suppression.
    if (son === null || artiste === null) throw new RessourceIntrouvable();
    const toutes = await versions.listerDuSon(son.id);
    const principale = principaleDe(son, toutes);
    return {
      partage,
      artiste,
      son,
      dureeMs: principale.dureeMs ?? 0,
      versions: trierVersions(toutes, son.versionPrincipaleId).filter(
        (version) => version.statut === "pret",
      ),
    };
  }
}
