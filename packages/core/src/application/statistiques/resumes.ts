import { resumer } from "../../domain/statistiques/resume.js";

import type { Son } from "../../domain/sons/son.js";
import type { EcouteObservee } from "../../domain/statistiques/calculs.js";
import type { Resume } from "../../domain/statistiques/resume.js";
import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { DepotStatistiques, DepotVersions, Periode } from "../ports/depots.js";

export interface DependancesStatistiques {
  readonly versions: DepotVersions;
  readonly statistiques: DepotStatistiques;
}

export interface DonneesSon {
  readonly son: Son;
  readonly dureeMs: number;
  readonly ecoutes: readonly EcouteObservee[];
  readonly resume: Resume;
}

/** La durée d'un son : celle de sa version principale (0 tant qu'elle est inconnue). */
export async function dureeDe(versions: DepotVersions, son: Son): Promise<number> {
  const liste = await versions.listerDuSon(son.id);
  return liste.find((version) => version.id === son.versionPrincipaleId)?.dureeMs ?? 0;
}

/** Les écoutes et le résumé de chacun de ces sons, dans leur ordre. */
export async function donneesDesSons(
  dependances: DependancesStatistiques,
  sons: readonly Son[],
  periode: Periode,
): Promise<readonly DonneesSon[]> {
  const ids = sons.map((son) => son.id);
  const [ecoutes, votes, durees] = await Promise.all([
    dependances.statistiques.ecoutes(ids, periode),
    dependances.statistiques.votesParSon(ids),
    Promise.all(sons.map((son) => dureeDe(dependances.versions, son))),
  ]);
  return sons.map((son, index) => {
    const dureeMs = durees[index] ?? 0;
    const siennes = ecoutes.filter((ecoute) => ecoute.sonId === son.id);
    return {
      son,
      dureeMs,
      ecoutes: siennes,
      resume: resumer(siennes, dureeMs, votes.get(son.id) ?? 0),
    };
  });
}

export async function resumerSons(
  dependances: DependancesStatistiques,
  sons: readonly Son[],
  periode: Periode,
): Promise<ReadonlyMap<IdSon, Resume>> {
  const donnees = await donneesDesSons(dependances, sons, periode);
  return new Map(donnees.map((donnee) => [donnee.son.id, donnee.resume]));
}
