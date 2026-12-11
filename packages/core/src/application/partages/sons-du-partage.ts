import { trierVersions } from "../../domain/versions/version.js";
import { urlImage } from "../pochettes.js";
import { principaleDe } from "../sons/vues.js";

import type { Partage } from "../../domain/partages/partage.js";
import type { Projet } from "../../domain/projets/projet.js";
import type { Son } from "../../domain/sons/son.js";
import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Version } from "../../domain/versions/version.js";
import type { DepotProjets, DepotSons, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Contrat (CibleProjet) : un projet partagé montre 40 sons au plus, la taille d'une tracklist. */
export const SONS_MAX_PAR_PROJET_PARTAGE = 40;

/** Un son tel qu'un proche peut l'écouter : la durée de sa principale et ses versions prêtes. */
export interface SonEcoutable {
  readonly son: Son;
  readonly dureeMs: number;
  /** La principale en tête : celles entre lesquelles on bascule. */
  readonly versions: readonly Version[];
  /** La pochette que l'artiste a déposée : le proche la voit aussi. */
  readonly pochette: UrlSignee | null;
}

export interface DepotsSonsDuPartage {
  readonly sons: DepotSons;
  readonly versions: DepotVersions;
  readonly projets: DepotProjets;
  readonly stockage: Pick<StockageFichiers, "urlSignee">;
}

/**
 * Les sons qu'un partage de projet donne à écouter : ceux que l'artiste n'a
 * pas écartés, dans l'ordre du projet (écart M5i). Un partage de son donne son son.
 */
export async function sonIdsDuPartage(
  depots: Pick<DepotsSonsDuPartage, "projets">,
  partage: Pick<Partage, "cible">,
): Promise<readonly IdSon[]> {
  if (partage.cible.type === "son") return [partage.cible.id];
  const lignes = await depots.projets.listerSons(partage.cible.id);
  return lignes
    .filter((ligne) => ligne.decision !== "ecarte")
    .toSorted((a, b) => a.position - b.position)
    .map((ligne) => ligne.sonId);
}

/** Le son tel qu'un proche l'écoute, et si sa principale peut être jouée. */
export async function decrireSon(
  depots: Pick<DepotsSonsDuPartage, "versions" | "stockage">,
  son: Son,
): Promise<{ readonly vue: SonEcoutable; readonly pret: boolean }> {
  const [toutes, pochette] = await Promise.all([
    depots.versions.listerDuSon(son.id),
    urlImage(depots.stockage, son.pochetteCle),
  ]);
  const principale = principaleDe(son, toutes);
  return {
    pret: principale.statut === "pret",
    vue: {
      son,
      dureeMs: principale.dureeMs ?? 0,
      versions: trierVersions(toutes, son.versionPrincipaleId).filter(
        (version) => version.statut === "pret",
      ),
      pochette,
    },
  };
}

async function ecoutable(depots: DepotsSonsDuPartage, son: Son): Promise<SonEcoutable | null> {
  const { vue, pret } = await decrireSon(depots, son);
  return pret ? vue : null;
}

/** Les sons prêts d'un projet, dans l'ordre, 40 au plus : ce qu'un proche verra. */
export async function sonsEcoutablesDuProjet(
  depots: DepotsSonsDuPartage,
  projet: Pick<Projet, "artisteId">,
  sonIds: readonly IdSon[],
): Promise<readonly SonEcoutable[]> {
  const sons = await depots.sons.listerParIds(projet.artisteId, sonIds);
  const parId = new Map(sons.map((son) => [son.id, son]));
  const dansLOrdre = sonIds.flatMap((id) => parId.get(id) ?? []);
  const vues = await Promise.all(dansLOrdre.map((son) => ecoutable(depots, son)));
  return vues
    .filter((vue): vue is SonEcoutable => vue !== null)
    .slice(0, SONS_MAX_PAR_PROJET_PARTAGE);
}
