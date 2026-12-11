import { lecturesParTranche, pic, tauxEcouteComplete } from "../../domain/statistiques/calculs.js";
import { urlImage } from "../pochettes.js";

import type { Projet } from "../../domain/projets/projet.js";
import type { Son } from "../../domain/sons/son.js";
import type { EcouteObservee } from "../../domain/statistiques/calculs.js";
import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type {
  DepotCommentaires,
  DepotProjets,
  DepotStatistiques,
  DepotVersions,
} from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Ce que l'écran 6 montre d'un son sans ouvrir ses statistiques (écart M7d). */
export interface ApercuSon {
  readonly ecoutes: number;
  readonly commentaires: number;
  readonly tauxEcouteComplete: number | null;
  readonly pic: { readonly debutMs: number; readonly finMs: number } | null;
  readonly formeOnde: UrlSignee | null;
  /** Le projet le plus récent qui contient le son ; null pour un single. */
  readonly projet: Projet | null;
}

export interface DependancesApercu {
  readonly versions: DepotVersions;
  readonly projets: DepotProjets;
  readonly commentaires: DepotCommentaires;
  readonly statistiques: DepotStatistiques;
  readonly stockage: Pick<StockageFichiers, "urlSignee">;
}

const TOUTE_PERIODE = { depuis: null, jusqua: null } as const;

async function apercuDe(
  dependances: DependancesApercu,
  son: Son,
  ecoutes: readonly EcouteObservee[],
  commentaires: number,
): Promise<ApercuSon> {
  const [versions, projets] = await Promise.all([
    dependances.versions.listerDuSon(son.id),
    dependances.projets.projetsDuSon(son.id),
  ]);
  const principale = versions.find((version) => version.id === son.versionPrincipaleId);
  const dureeMs = principale?.dureeMs ?? 0;
  const zone = pic(lecturesParTranche(ecoutes, dureeMs), dureeMs);
  return {
    ecoutes: ecoutes.length,
    commentaires,
    tauxEcouteComplete: tauxEcouteComplete(ecoutes, dureeMs),
    pic: zone === null ? null : { debutMs: zone.debutMs, finMs: zone.finMs },
    formeOnde: await urlImage(dependances.stockage, principale?.cleFormeOnde ?? null),
    projet: projets[0]?.projet ?? null,
  };
}

/** L'aperçu de chacun de ces sons : deux requêtes groupées, puis versions et projets par son. */
export async function apercusDesSons(
  dependances: DependancesApercu,
  sons: readonly Son[],
): Promise<ReadonlyMap<IdSon, ApercuSon>> {
  const ids = sons.map((son) => son.id);
  const [ecoutes, commentaires] = await Promise.all([
    dependances.statistiques.ecoutes(ids, TOUTE_PERIODE),
    dependances.commentaires.compterParSon(ids),
  ]);
  const apercus = await Promise.all(
    sons.map(
      async (son) =>
        [
          son.id,
          await apercuDe(
            dependances,
            son,
            ecoutes.filter((ecoute) => ecoute.sonId === son.id),
            commentaires.get(son.id) ?? 0,
          ),
        ] as const,
    ),
  );
  return new Map(apercus);
}
