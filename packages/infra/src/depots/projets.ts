import { decalage } from "@avant-premiere/core";
import { and, asc, count, desc, eq, gte, ne, sql } from "drizzle-orm";

import { projets, sonsDuProjet } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotProjets,
  FiltresProjets,
  Genre,
  IdCompte,
  IdProjet,
  IdSon,
  Page,
  PageDe,
  Projet,
  ProjetDuSon,
  ResumeProjet,
  SonDuProjet,
  TriProjets,
} from "@avant-premiere/core";
import type { SQL } from "drizzle-orm";

type LigneProjet = typeof projets.$inferSelect;

function versProjet(ligne: LigneProjet): Projet {
  return {
    ...ligne,
    id: ligne.id as IdProjet,
    artisteId: ligne.artisteId as IdCompte,
    genre: ligne.genre as Genre | null,
  };
}

const ORDRES: Readonly<Record<TriProjets, SQL[]>> = {
  "-creeLe": [desc(projets.creeLe), desc(projets.id)],
  creeLe: [asc(projets.creeLe), asc(projets.id)],
  titre: [asc(projets.titre), asc(projets.id)],
};

export class DepotProjetsDrizzle implements DepotProjets {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(projet: Projet): Promise<void> {
    await this.executeur.insert(projets).values(projet);
  }

  async trouverParId(id: IdProjet): Promise<Projet | null> {
    const [ligne] = await this.executeur.select().from(projets).where(eq(projets.id, id));
    return ligne === undefined ? null : versProjet(ligne);
  }

  async listerIds(artisteId: IdCompte): Promise<readonly IdProjet[]> {
    const lignes = await this.executeur
      .select({ id: projets.id })
      .from(projets)
      .where(eq(projets.artisteId, artisteId));
    return lignes.map((ligne) => ligne.id as IdProjet);
  }

  async listerPublics(
    artisteId: IdCompte,
    depuis: string | null,
    page: Page,
  ): Promise<PageDe<Projet>> {
    const conditions = and(
      eq(projets.artisteId, artisteId),
      ne(projets.visibilite, "privee"),
      depuis === null ? undefined : gte(projets.sortiePrevueLe, depuis),
    );
    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select()
        .from(projets)
        .where(conditions)
        .orderBy(sql`${projets.sortiePrevueLe} asc nulls last`, asc(projets.id))
        .limit(page.limit)
        .offset(decalage(page)),
      this.executeur.select({ total: count() }).from(projets).where(conditions),
    ]);
    return { elements: lignes.map(versProjet), total: total?.total ?? 0 };
  }

  async enregistrer(projet: Projet): Promise<void> {
    const { id, ...colonnes } = projet;
    await this.executeur.update(projets).set(colonnes).where(eq(projets.id, id));
  }

  async supprimer(id: IdProjet): Promise<void> {
    await this.executeur.delete(projets).where(eq(projets.id, id));
  }

  async lister(
    artisteId: IdCompte,
    filtres: FiltresProjets,
    page: Page,
  ): Promise<PageDe<ResumeProjet>> {
    const conditions = and(
      eq(projets.artisteId, artisteId),
      filtres.type === undefined ? undefined : eq(projets.type, filtres.type),
    );
    const nombre = this.executeur
      .select({ projetId: sonsDuProjet.projetId, sons: count().as("sons") })
      .from(sonsDuProjet)
      .groupBy(sonsDuProjet.projetId)
      .as("nombre");
    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select({ projet: projets, sons: sql<number>`coalesce(${nombre.sons}, 0)`.mapWith(Number) })
        .from(projets)
        .leftJoin(nombre, eq(nombre.projetId, projets.id))
        .where(conditions)
        .orderBy(...ORDRES[filtres.tri])
        .limit(page.limit)
        .offset(decalage(page)),
      this.executeur.select({ total: count() }).from(projets).where(conditions),
    ]);
    return {
      elements: lignes.map((ligne) => ({
        projet: versProjet(ligne.projet),
        sons: ligne.sons,
      })),
      total: total?.total ?? 0,
    };
  }

  async listerSons(projetId: IdProjet): Promise<readonly SonDuProjet[]> {
    const lignes = await this.executeur
      .select({
        sonId: sonsDuProjet.sonId,
        decision: sonsDuProjet.decision,
        position: sonsDuProjet.position,
      })
      .from(sonsDuProjet)
      .where(eq(sonsDuProjet.projetId, projetId))
      .orderBy(asc(sonsDuProjet.position));
    return lignes.map((ligne) => ({ ...ligne, sonId: ligne.sonId as IdSon }));
  }

  async remplacerSons(projetId: IdProjet, sons: readonly SonDuProjet[]): Promise<void> {
    // L'ancienne liste part et la nouvelle arrive ensemble (point de sauvegarde).
    await this.executeur.transaction(async (transaction) => {
      await transaction.delete(sonsDuProjet).where(eq(sonsDuProjet.projetId, projetId));
      if (sons.length === 0) return;
      await transaction.insert(sonsDuProjet).values(sons.map((son) => ({ ...son, projetId })));
    });
  }

  async projetsDuSon(sonId: IdSon): Promise<readonly ProjetDuSon[]> {
    const lignes = await this.executeur
      .select({ projet: projets, decision: sonsDuProjet.decision })
      .from(projets)
      .innerJoin(sonsDuProjet, eq(sonsDuProjet.projetId, projets.id))
      .where(eq(sonsDuProjet.sonId, sonId))
      .orderBy(...ORDRES["-creeLe"]);
    return lignes.map((ligne) => ({ projet: versProjet(ligne.projet), decision: ligne.decision }));
  }
}
