import { and, count, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";

import { artistes, demandesLien, ecoutes, partages } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  CiblePartage,
  DemandeLien,
  DepotDemandesLien,
  DepotPartages,
  Email,
  FiltresPartages,
  IdCompte,
  IdDemande,
  IdPartage,
  IdProjet,
  IdSon,
  IdSondage,
  Page,
  PageDe,
  Partage,
  Prenom,
} from "@avant-premiere/core";
import type { SQL } from "drizzle-orm";

const COLONNES = {
  ligne: partages,
  nomSceneArtiste: artistes.nomScene,
};

type LignePartage = typeof partages.$inferSelect;

function versPartage({
  ligne,
  nomSceneArtiste,
}: {
  ligne: LignePartage;
  nomSceneArtiste: string;
}): Partage {
  const { sonId, projetId, cibleType, ...colonnes } = ligne;
  return {
    ...colonnes,
    id: colonnes.id as IdPartage,
    artisteId: colonnes.artisteId as IdCompte,
    sondageId: colonnes.sondageId as IdSondage | null,
    nomSceneArtiste,
    cible: cibleDe(cibleType, sonId ?? projetId),
  };
}

/** Les contraintes partages_*_si_cible_* garantissent l'identifiant qui va avec le type. */
function cibleDe(type: LignePartage["cibleType"], id: string | null): CiblePartage {
  if (type === "son" && id !== null) return { type, id: id as IdSon };
  if (type === "projet" && id !== null) return { type, id: id as IdProjet };
  throw new Error(`Cible de partage non prise en charge : ${type}`);
}

/**
 * Un lien donne encore accès (R10) : ni révoqué, ni expiré, ni épuisé. Même
 * définition que etatPartage dans le cœur, écrite en SQL pour filtrer et paginer.
 */
function estActif(maintenant: Date): SQL | undefined {
  return and(
    or(isNull(partages.revoqueLe), gt(partages.revoqueLe, maintenant)),
    or(isNull(partages.expireLe), gt(partages.expireLe, maintenant)),
    or(isNull(partages.ecoutesMax), lt(partages.ecoutesUtilisees, partages.ecoutesMax)),
  );
}

export class DepotPartagesDrizzle implements DepotPartages {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(partage: Partage): Promise<void> {
    // Le nom de scène vient du profil de l'artiste (jointure) : il n'est pas recopié.
    const { cible, ...colonnes } = partage;
    await this.executeur.insert(partages).values({
      ...colonnes,
      cibleType: cible.type,
      sonId: cible.type === "son" ? cible.id : null,
      projetId: cible.type === "projet" ? cible.id : null,
    });
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<Partage | null> {
    return this.trouver(eq(partages.empreinteJeton, empreinteJeton));
  }

  trouverParId(id: IdPartage): Promise<Partage | null> {
    return this.trouver(eq(partages.id, id));
  }

  async lister(
    artisteId: IdCompte,
    filtres: FiltresPartages,
    maintenant: Date,
    page: Page,
  ): Promise<PageDe<Partage>> {
    const actif = estActif(maintenant) ?? sql`true`;
    const conditions = and(
      eq(partages.artisteId, artisteId),
      filtres.avecMasques === true ? undefined : isNull(partages.masqueLe),
      filtres.cibleType === undefined ? undefined : eq(partages.cibleType, filtres.cibleType),
      filtres.cibleId === undefined
        ? undefined
        : or(eq(partages.sonId, filtres.cibleId), eq(partages.projetId, filtres.cibleId)),
      filtres.actif === undefined ? undefined : filtres.actif ? actif : sql`not (${actif})`,
    );
    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select(COLONNES)
        .from(partages)
        .innerJoin(artistes, eq(artistes.compteId, partages.artisteId))
        .where(conditions)
        .orderBy(desc(partages.creeLe), desc(partages.id))
        .limit(page.limit)
        .offset((page.page - 1) * page.limit),
      this.executeur.select({ total: count() }).from(partages).where(conditions),
    ]);
    return { elements: lignes.map(versPartage), total: total?.total ?? 0 };
  }

  async masquer(id: IdPartage, masqueLe: Date): Promise<boolean> {
    const modifies = await this.executeur
      .update(partages)
      .set({ masqueLe })
      .where(and(eq(partages.id, id), isNull(partages.masqueLe)))
      .returning({ id: partages.id });
    return modifies.length > 0;
  }

  async revoquer(id: IdPartage, revoqueLe: Date, motif: string | null): Promise<boolean> {
    const modifies = await this.executeur
      .update(partages)
      .set({ revoqueLe, motifRevocation: motif })
      .where(and(eq(partages.id, id), isNull(partages.revoqueLe)))
      .returning({ id: partages.id });
    return modifies.length > 0;
  }

  async revoquerTousDe(artisteId: IdCompte, revoqueLe: Date, motif: string): Promise<void> {
    await this.executeur
      .update(partages)
      .set({ revoqueLe, motifRevocation: motif })
      .where(and(eq(partages.artisteId, artisteId), isNull(partages.revoqueLe)));
  }

  async retablirRevoques(artisteId: IdCompte, revoqueLe: Date, motif: string): Promise<void> {
    await this.executeur
      .update(partages)
      .set({ revoqueLe: null, motifRevocation: null })
      .where(
        and(
          eq(partages.artisteId, artisteId),
          eq(partages.revoqueLe, revoqueLe),
          eq(partages.motifRevocation, motif),
        ),
      );
  }

  async consommerEcoute(id: IdPartage): Promise<boolean> {
    // Une seule écriture conditionnelle : deux écoutes simultanées ne dépassent pas le plafond.
    const modifies = await this.executeur
      .update(partages)
      .set({ ecoutesUtilisees: sql`${partages.ecoutesUtilisees} + 1` })
      .where(
        and(
          eq(partages.id, id),
          or(isNull(partages.ecoutesMax), lt(partages.ecoutesUtilisees, partages.ecoutesMax)),
        ),
      )
      .returning({ id: partages.id });
    return modifies.length > 0;
  }

  async ecoutesParCompte(compteId: IdCompte): Promise<readonly Partage[]> {
    const lignes = await this.executeur
      .select(COLONNES)
      .from(partages)
      .innerJoin(artistes, eq(artistes.compteId, partages.artisteId))
      .where(
        inArray(
          partages.id,
          this.executeur
            .selectDistinct({ id: ecoutes.partageId })
            .from(ecoutes)
            .where(eq(ecoutes.compteId, compteId)),
        ),
      )
      .orderBy(desc(partages.creeLe), desc(partages.id));
    return lignes.map(versPartage);
  }

  private async trouver(condition: SQL): Promise<Partage | null> {
    const [ligne] = await this.executeur
      .select(COLONNES)
      .from(partages)
      .innerJoin(artistes, eq(artistes.compteId, partages.artisteId))
      .where(condition);
    return ligne === undefined ? null : versPartage(ligne);
  }
}

export class DepotDemandesLienDrizzle implements DepotDemandesLien {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(demande: DemandeLien): Promise<void> {
    await this.executeur.insert(demandesLien).values(demande);
  }

  async listerDuPartage(partageId: IdPartage, page: Page): Promise<PageDe<DemandeLien>> {
    const condition = eq(demandesLien.partageId, partageId);
    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select()
        .from(demandesLien)
        .where(condition)
        .orderBy(desc(demandesLien.demandeeLe), desc(demandesLien.id))
        .limit(page.limit)
        .offset((page.page - 1) * page.limit),
      this.executeur.select({ total: count() }).from(demandesLien).where(condition),
    ]);
    return {
      elements: lignes.map((ligne) => ({
        ...ligne,
        id: ligne.id as IdDemande,
        partageId: ligne.partageId as IdPartage,
        prenom: ligne.prenom as Prenom,
        email: ligne.email as Email,
      })),
      total: total?.total ?? 0,
    };
  }
}
