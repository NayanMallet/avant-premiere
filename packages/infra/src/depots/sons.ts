import { AdresseDejaPrise, decalage } from "@avant-premiere/core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  lte,
  or,
  sql,
} from "drizzle-orm";

import { violeUnicite } from "../base/erreurs-pg.js";
import { sons, sonsDuProjet, versions } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotSons,
  FiltresSons,
  Genre,
  IdCompte,
  IdSon,
  IdVersion,
  Page,
  PageDe,
  ResumeSon,
  Slug,
  Son,
  SonPublie,
  TriSons,
  TriSonsPublics,
} from "@avant-premiere/core";
import type { SQL } from "drizzle-orm";

type LigneSon = typeof sons.$inferSelect;

function versSon(ligne: LigneSon): Son {
  return {
    ...ligne,
    id: ligne.id as IdSon,
    artisteId: ligne.artisteId as IdCompte,
    slug: ligne.slug as Slug | null,
    genre: ligne.genre as Genre | null,
    versionPrincipaleId: ligne.versionPrincipaleId as IdVersion,
  };
}

/** Les colonnes tableau de PostgreSQL attendent des tableaux modifiables. */
function versLigne(son: Son): typeof sons.$inferInsert {
  return { ...son, tags: [...son.tags], artistes: [...son.artistes] };
}

/** Caractères spéciaux de LIKE, échappés : la recherche porte sur le texte tel quel. */
function motif(recherche: string): string {
  return `%${recherche.replaceAll(/[\\%_]/gu, (caractere) => `\\${caractere}`)}%`;
}

const ORDRES: Readonly<Record<TriSons, SQL[]>> = {
  "-creeLe": [desc(sons.creeLe), desc(sons.id)],
  creeLe: [asc(sons.creeLe), asc(sons.id)],
  titre: [asc(sons.titre), asc(sons.id)],
  // Les écoutes arrivent avec le jalon M3 : d'ici là, ordre de création.
  "-ecoutes": [desc(sons.creeLe), desc(sons.id)],
};

export class DepotSonsDrizzle implements DepotSons {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(son: Son): Promise<void> {
    await this.executeur.insert(sons).values(versLigne(son));
  }

  async trouverParId(id: IdSon): Promise<Son | null> {
    const [ligne] = await this.executeur.select().from(sons).where(eq(sons.id, id));
    return ligne === undefined ? null : versSon(ligne);
  }

  async enregistrer(son: Son): Promise<void> {
    const { id, ...colonnes } = versLigne(son);
    try {
      await this.executeur.update(sons).set(colonnes).where(eq(sons.id, id));
    } catch (erreur) {
      if (violeUnicite(erreur, "sons_artiste_slug_unique")) {
        throw new AdresseDejaPrise(son.slug ?? "");
      }
      throw erreur;
    }
  }

  async supprimer(id: IdSon): Promise<void> {
    await this.executeur.delete(sons).where(eq(sons.id, id));
  }

  async listerParIds(artisteId: IdCompte, ids: readonly IdSon[]): Promise<readonly Son[]> {
    if (ids.length === 0) return [];
    const lignes = await this.executeur
      .select()
      .from(sons)
      .where(and(eq(sons.artisteId, artisteId), inArray(sons.id, [...ids])));
    return lignes.map(versSon);
  }

  async listerIds(artisteId: IdCompte): Promise<readonly IdSon[]> {
    const lignes = await this.executeur
      .select({ id: sons.id })
      .from(sons)
      .where(eq(sons.artisteId, artisteId));
    return lignes.map((ligne) => ligne.id as IdSon);
  }

  /** Ligne 24 : la date de publication d'un son public sans date est sa création. */
  async listerPublies(
    artisteId: IdCompte,
    maintenant: Date,
    tri: TriSonsPublics,
    page: Page,
  ): Promise<PageDe<SonPublie>> {
    const publieLe = sql<Date>`coalesce(${sons.publieLe}, ${sons.creeLe})`;
    const conditions = and(
      eq(sons.artisteId, artisteId),
      or(
        eq(sons.visibilite, "publique"),
        and(eq(sons.visibilite, "programmee"), lte(sons.publieLe, maintenant)),
      ),
      eq(versions.statut, "pret"),
      isNotNull(versions.dureeMs),
    );
    const sens = tri === "publieLe" ? asc : desc;
    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select({ son: sons, dureeMs: versions.dureeMs })
        .from(sons)
        .innerJoin(versions, eq(versions.id, sons.versionPrincipaleId))
        .where(conditions)
        .orderBy(sens(publieLe), sens(sons.id))
        .limit(page.limit)
        .offset(decalage(page)),
      this.executeur
        .select({ total: count() })
        .from(sons)
        .innerJoin(versions, eq(versions.id, sons.versionPrincipaleId))
        .where(conditions),
    ]);
    return {
      elements: lignes.map(({ son, dureeMs }) => ({
        son: versSon(son),
        dureeMs: dureeMs ?? 0,
        publieLe: son.publieLe ?? son.creeLe,
      })),
      total: total?.total ?? 0,
    };
  }

  async lister(artisteId: IdCompte, filtres: FiltresSons, page: Page): Promise<PageDe<ResumeSon>> {
    const principale = this.executeur
      .select({
        sonId: versions.sonId,
        statut: versions.statut,
        dureeMs: versions.dureeMs,
      })
      .from(versions)
      .innerJoin(sons, eq(sons.versionPrincipaleId, versions.id))
      .as("principale");
    const nombre = this.executeur
      .select({ sonId: versions.sonId, versions: count().as("versions") })
      .from(versions)
      .groupBy(versions.sonId)
      .as("nombre");

    const conditions = and(
      eq(sons.artisteId, artisteId),
      filtres.projetId === undefined
        ? undefined
        : exists(
            this.executeur
              .select({ un: sonsDuProjet.sonId })
              .from(sonsDuProjet)
              .where(
                and(eq(sonsDuProjet.sonId, sons.id), eq(sonsDuProjet.projetId, filtres.projetId)),
              ),
          ),
      filtres.visibilite === undefined ? undefined : eq(sons.visibilite, filtres.visibilite),
      filtres.statut === undefined ? undefined : eq(principale.statut, filtres.statut),
      filtres.recherche === undefined
        ? undefined
        : or(
            ilike(sons.titre, motif(filtres.recherche)),
            sql`exists (select 1 from unnest(${sons.tags}) as tag where tag ilike ${motif(filtres.recherche)})`,
          ),
    );

    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select({
          son: sons,
          statut: principale.statut,
          dureeMs: principale.dureeMs,
          versions: nombre.versions,
        })
        .from(sons)
        .innerJoin(principale, eq(principale.sonId, sons.id))
        .innerJoin(nombre, eq(nombre.sonId, sons.id))
        .where(conditions)
        .orderBy(...ORDRES[filtres.tri])
        .limit(page.limit)
        .offset(decalage(page)),
      this.executeur
        .select({ total: count() })
        .from(sons)
        .innerJoin(principale, eq(principale.sonId, sons.id))
        .where(conditions),
    ]);
    return {
      elements: lignes.map((ligne) => ({
        son: versSon(ligne.son),
        statut: ligne.statut,
        dureeMs: ligne.dureeMs,
        versions: ligne.versions,
      })),
      total: total?.total ?? 0,
    };
  }
}
