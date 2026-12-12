import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";
import { statutSondage } from "../../domain/sondages/sondage.js";
import { urlImage } from "../pochettes.js";

import { decrireSon, sonIdsDuPartage, sonsEcoutablesDuProjet } from "./sons-du-partage.js";
import { partageDuJeton } from "./vues.js";

import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Partage } from "../../domain/partages/partage.js";
import type { Projet } from "../../domain/projets/projet.js";
import type { Sondage, StatutSondage } from "../../domain/sondages/sondage.js";
import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type {
  DepotArtistes,
  DepotCommentaires,
  DepotPartages,
  DepotProjets,
  DepotSondages,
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
  /** Le sondage joint au lien, pour sa carte (écran 5, écart M7f) ; null sans sondage. */
  readonly sondage: { readonly sondage: Sondage; readonly statut: StatutSondage } | null;
  /**
   * Commentaires reçus par chaque son de la cible, tous partages confondus ;
   * null quand le lien n'ouvre pas les commentaires (écart M7f). Un nombre,
   * jamais un contenu : R4 tient toujours.
   */
  readonly commentaires: ReadonlyMap<IdSon, number> | null;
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
      readonly sondages: DepotSondages;
      readonly commentaires: DepotCommentaires;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
      readonly stockage: Pick<StockageFichiers, "urlSignee">;
    },
  ) {}

  async executer(jeton: string): Promise<VuePartageOuvert> {
    const { artistes, horloge } = this.dependances;
    const partage = await partageDuJeton(this.dependances, jeton);
    const maintenant = horloge.maintenant();
    exigerPartageAccessible(partage, maintenant);

    const [cible, artiste, sondage] = await Promise.all([
      this.cible(partage),
      artistes.trouverParCompte(partage.artisteId),
      partage.sondageId === null ? null : this.dependances.sondages.trouverParId(partage.sondageId),
    ]);
    // Supprimer la cible emporte ses partages (cascade) : ce cas ne se produit qu'en pleine suppression.
    if (cible === null || artiste === null) throw new RessourceIntrouvable();
    const commentaires = partage.commentairesAutorises
      ? await this.dependances.commentaires.compterParSon(sonsDe(cible))
      : null;
    return {
      partage,
      artiste,
      cible,
      sondage: sondage === null ? null : { sondage, statut: statutSondage(sondage, maintenant) },
      commentaires,
    };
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

function sonsDe(cible: CibleOuverte): IdSon[] {
  return cible.type === "son" ? [cible.son.id] : cible.sons.map(({ son }) => son.id);
}
