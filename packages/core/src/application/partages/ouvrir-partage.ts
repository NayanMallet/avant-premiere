import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";
import { urlImage } from "../pochettes.js";

import { decrireSon, sonIdsDuPartage, sonsEcoutablesDuProjet } from "./sons-du-partage.js";
import { partageDuJeton } from "./vues.js";

import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Partage } from "../../domain/partages/partage.js";
import type { Projet } from "../../domain/projets/projet.js";
import type {
  DepotArtistes,
  DepotPartages,
  DepotProjets,
  DepotSons,
  DepotVersions,
} from "../ports/depots.js";
import type { GenerateurJetons, Horloge, StockageFichiers, UrlSignee } from "../ports/services.js";
import type { SonEcoutable } from "./sons-du-partage.js";

/** La cible d'un lien ouvert : un son, ou un projet et ses sons dans l'ordre. */
export type CibleOuverte =
  | ({ readonly type: "son" } & SonEcoutable)
  | {
      readonly type: "projet";
      readonly projet: Projet;
      readonly pochette: UrlSignee | null;
      readonly sons: readonly SonEcoutable[];
    };

/** Ce qu'un proche voit en ouvrant le lien (PartageOuvert). */
export interface VuePartageOuvert {
  readonly partage: Partage;
  readonly artiste: ProfilArtiste;
  readonly cible: CibleOuverte;
}

/**
 * Contrat, ligne 57 (écrans 1, 5 et 13) : la cible d'un lien, ou le 410 qui
 * dit pourquoi il ne donne plus accès (R10). Un GET ne compte aucune écoute.
 */
export class OuvrirPartage {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly projets: DepotProjets;
      readonly artistes: DepotArtistes;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
      readonly stockage: Pick<StockageFichiers, "urlSignee">;
    },
  ) {}

  async executer(jeton: string): Promise<VuePartageOuvert> {
    const { artistes, horloge } = this.dependances;
    const partage = await partageDuJeton(this.dependances, jeton);
    exigerPartageAccessible(partage, horloge.maintenant());

    const [cible, artiste] = await Promise.all([
      this.cible(partage),
      artistes.trouverParCompte(partage.artisteId),
    ]);
    // Supprimer la cible emporte ses partages (cascade) : ce cas ne se produit qu'en pleine suppression.
    if (cible === null || artiste === null) throw new RessourceIntrouvable();
    return { partage, artiste, cible };
  }

  private async cible(partage: Partage): Promise<CibleOuverte | null> {
    const { sons, projets } = this.dependances;
    if (partage.cible.type === "son") {
      const son = await sons.trouverParId(partage.cible.id);
      if (son === null) return null;
      return { type: "son", ...(await decrireSon(this.dependances, son)).vue };
    }
    const projet = await projets.trouverParId(partage.cible.id);
    if (projet === null) return null;
    const ids = await sonIdsDuPartage(this.dependances, partage);
    return {
      type: "projet",
      projet,
      pochette: await urlImage(this.dependances.stockage, projet.pochetteCle),
      sons: await sonsEcoutablesDuProjet(this.dependances, projet, ids),
    };
  }
}
