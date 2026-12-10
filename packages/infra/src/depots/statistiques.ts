import { and, asc, count, eq, gte, inArray, lte, sql } from "drizzle-orm";

import {
  ecoutes,
  invites,
  optionsSondage,
  segmentsEcoute,
  versions,
  votes,
} from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotStatistiques,
  EcouteObservee,
  IdSon,
  IdVersion,
  PassageJoue,
  Periode,
} from "@avant-premiere/core";

/**
 * Lecture des données brutes des statistiques. Les calculs (écoute complète,
 * réécoutes, rétention) restent dans le cœur, testés sans base (ADR 0018).
 */
export class DepotStatistiquesDrizzle implements DepotStatistiques {
  constructor(private readonly executeur: Executeur) {}

  async ecoutes(sonIds: readonly IdSon[], periode: Periode): Promise<readonly EcouteObservee[]> {
    if (sonIds.length === 0) return [];
    const conditions = and(
      inArray(ecoutes.sonId, [...sonIds]),
      periode.depuis === null ? undefined : gte(ecoutes.ouverteLe, periode.depuis),
      periode.jusqua === null ? undefined : lte(ecoutes.ouverteLe, periode.jusqua),
    );
    const [lignes, segments] = await Promise.all([
      this.executeur
        .select({
          id: ecoutes.id,
          sonId: ecoutes.sonId,
          compteId: ecoutes.compteId,
          inviteId: ecoutes.inviteId,
          anonyme: invites.anonyme,
        })
        .from(ecoutes)
        .leftJoin(invites, eq(invites.id, ecoutes.inviteId))
        .where(conditions)
        .orderBy(asc(ecoutes.ouverteLe), asc(ecoutes.id)),
      this.executeur
        .select({
          ecouteId: segmentsEcoute.ecouteId,
          versionId: segmentsEcoute.versionId,
          passages: segmentsEcoute.passages,
        })
        .from(segmentsEcoute)
        .innerJoin(ecoutes, eq(ecoutes.id, segmentsEcoute.ecouteId))
        .where(conditions)
        .orderBy(asc(segmentsEcoute.ecouteId), asc(segmentsEcoute.numero)),
    ]);
    const passages = new Map<string, PassageJoue[]>();
    for (const segment of segments) {
      const liste = passages.get(segment.ecouteId) ?? [];
      for (const passage of segment.passages) {
        liste.push({ ...passage, versionId: segment.versionId as IdVersion });
      }
      passages.set(segment.ecouteId, liste);
    }
    return lignes.map((ligne) => ({
      sonId: ligne.sonId as IdSon,
      auditeur: ligne.compteId ?? ligne.inviteId ?? ligne.id,
      anonyme: ligne.anonyme === true,
      passages: passages.get(ligne.id) ?? [],
    }));
  }

  async votesParSon(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>> {
    if (sonIds.length === 0) return new Map();
    // Une option désigne une version (dont on lit le son) ou un extrait (qui porte le son).
    const son = sql<string>`coalesce(${versions.sonId}, ${optionsSondage.sonId})`;
    const lignes = await this.executeur
      .select({ sonId: son, votes: count() })
      .from(votes)
      .innerJoin(optionsSondage, eq(optionsSondage.id, votes.optionId))
      .leftJoin(versions, eq(versions.id, optionsSondage.versionId))
      .where(inArray(son, [...sonIds]))
      .groupBy(son);
    return new Map(lignes.map((ligne) => [ligne.sonId as IdSon, ligne.votes]));
  }

  async votesParVersion(sonId: IdSon): Promise<ReadonlyMap<IdVersion, number>> {
    const lignes = await this.executeur
      .select({ versionId: versions.id, votes: count() })
      .from(votes)
      .innerJoin(optionsSondage, eq(optionsSondage.id, votes.optionId))
      .innerJoin(versions, eq(versions.id, optionsSondage.versionId))
      .where(eq(versions.sonId, sonId))
      .groupBy(versions.id);
    return new Map(lignes.map((ligne) => [ligne.versionId as IdVersion, ligne.votes]));
  }
}
