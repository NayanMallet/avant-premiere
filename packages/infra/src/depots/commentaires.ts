import { and, asc, count, eq, gt, gte, inArray, isNull, lte, or } from "drizzle-orm";

import { commentaires } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  Commentaire,
  DepotCommentaires,
  FiltresCommentaires,
  IdCommentaire,
  IdCompte,
  IdInvite,
  IdPartage,
  IdSon,
  IdVersion,
  PorteeCommentaires,
  Prenom,
  Votant,
} from "@avant-premiere/core";
import type { SQL } from "drizzle-orm";

type LigneCommentaire = typeof commentaires.$inferSelect;

function versCommentaire(ligne: LigneCommentaire): Commentaire {
  const { auteurPrenom, auteurAnonyme, ...colonnes } = ligne;
  return {
    ...colonnes,
    id: colonnes.id as IdCommentaire,
    sonId: colonnes.sonId as IdSon,
    versionId: colonnes.versionId as IdVersion,
    partageId: colonnes.partageId as IdPartage | null,
    compteId: colonnes.compteId as IdCompte | null,
    inviteId: colonnes.inviteId as IdInvite | null,
    auteur: { prenom: auteurPrenom as Prenom | null, anonyme: auteurAnonyme },
  };
}

/** Ce qu'une personne peut lire (voir PorteeCommentaires dans le cœur). */
function portee(choix: PorteeCommentaires): SQL | undefined {
  switch (choix.type) {
    case "tout": {
      return undefined;
    }
    case "public": {
      return isNull(commentaires.partageId);
    }
    case "partage": {
      return or(
        eq(commentaires.partageId, choix.partageId),
        eq(commentaires.compteId, choix.artisteId),
      );
    }
  }
}

/** Le curseur : strictement après (position, identifiant), dans l'ordre de tri. */
function filtres({ versionId, depuisMs, jusquAMs, apres }: FiltresCommentaires): SQL[] {
  const conditions: (SQL | undefined)[] = [
    versionId === undefined ? undefined : eq(commentaires.versionId, versionId),
    depuisMs === undefined ? undefined : gte(commentaires.positionMs, depuisMs),
    jusquAMs === undefined ? undefined : lte(commentaires.positionMs, jusquAMs),
    apres === undefined
      ? undefined
      : or(
          gt(commentaires.positionMs, apres.positionMs),
          and(eq(commentaires.positionMs, apres.positionMs), gt(commentaires.id, apres.id)),
        ),
  ];
  return conditions.filter((condition) => condition !== undefined);
}

function deCeVotant(votant: Votant): SQL | undefined {
  if (votant.compteId !== null) return eq(commentaires.compteId, votant.compteId);
  if (votant.inviteId !== null) return eq(commentaires.inviteId, votant.inviteId);
  return undefined;
}

export class DepotCommentairesDrizzle implements DepotCommentaires {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(commentaire: Commentaire): Promise<void> {
    const { auteur, ...colonnes } = commentaire;
    await this.executeur.insert(commentaires).values({
      ...colonnes,
      auteurPrenom: auteur.prenom,
      auteurAnonyme: auteur.anonyme,
    });
  }

  async trouverParId(id: IdCommentaire): Promise<Commentaire | null> {
    const [ligne] = await this.executeur.select().from(commentaires).where(eq(commentaires.id, id));
    return ligne === undefined ? null : versCommentaire(ligne);
  }

  async supprimer(id: IdCommentaire): Promise<void> {
    await this.executeur.delete(commentaires).where(eq(commentaires.id, id));
  }

  async lister(
    sonId: IdSon,
    choix: PorteeCommentaires,
    criteres: FiltresCommentaires,
    limit: number,
  ): Promise<readonly Commentaire[]> {
    const lignes = await this.executeur
      .select()
      .from(commentaires)
      .where(and(eq(commentaires.sonId, sonId), portee(choix), ...filtres(criteres)))
      .orderBy(asc(commentaires.positionMs), asc(commentaires.id))
      .limit(limit);
    return lignes.map(versCommentaire);
  }

  async aCommente(sonId: IdSon, votant: Votant): Promise<boolean> {
    const condition = deCeVotant(votant);
    if (condition === undefined) return false;
    const [ligne] = await this.executeur
      .select({ id: commentaires.id })
      .from(commentaires)
      .where(and(eq(commentaires.sonId, sonId), condition))
      .limit(1);
    return ligne !== undefined;
  }

  /** Écran 16 : combien de commentaires la personne a laissés sur chaque son. */
  async compterDuVotant(
    sonIds: readonly IdSon[],
    votant: Votant,
  ): Promise<ReadonlyMap<IdSon, number>> {
    const condition = deCeVotant(votant);
    if (condition === undefined || sonIds.length === 0) return new Map();
    const lignes = await this.executeur
      .select({ sonId: commentaires.sonId, nombre: count() })
      .from(commentaires)
      .where(and(inArray(commentaires.sonId, [...sonIds]), condition))
      .groupBy(commentaires.sonId);
    return new Map(lignes.map((ligne) => [ligne.sonId as IdSon, ligne.nombre]));
  }
  async compterParSon(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>> {
    if (sonIds.length === 0) return new Map();
    const lignes = await this.executeur
      .select({ sonId: commentaires.sonId, nombre: count() })
      .from(commentaires)
      .where(inArray(commentaires.sonId, [...sonIds]))
      .groupBy(commentaires.sonId);
    return new Map(lignes.map((ligne) => [ligne.sonId as IdSon, ligne.nombre]));
  }
}
