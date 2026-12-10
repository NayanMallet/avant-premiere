import { DejaVote } from "@avant-premiere/core";
import { and, asc, count, desc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";

import { violeUnicite } from "../base/erreurs-pg.js";
import { optionsSondage, sondages, votes } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  CibleOption,
  DepotSondages,
  DepotVotes,
  IdCompte,
  IdInvite,
  IdOption,
  IdSon,
  IdSondage,
  IdVersion,
  OptionSondage,
  Page,
  PageDe,
  ResumeSondage,
  Sondage,
  StatutSondage,
  Votant,
  Vote,
} from "@avant-premiere/core";
import type { SQL } from "drizzle-orm";

type LigneSondage = typeof sondages.$inferSelect;
type LigneOption = typeof optionsSondage.$inferSelect;

function versCible(ligne: LigneOption): CibleOption {
  if (ligne.versionId !== null) return { type: "version", versionId: ligne.versionId as IdVersion };
  // La contrainte options_sondage_cible_valide garantit son, début et fin d'un extrait.
  return {
    type: "extrait",
    sonId: ligne.sonId as IdSon,
    debutMs: ligne.debutMs ?? 0,
    finMs: ligne.finMs ?? 0,
  };
}

function versOption(ligne: LigneOption): OptionSondage {
  return { id: ligne.id as IdOption, libelle: ligne.libelle, cible: versCible(ligne) };
}

function versSondage(ligne: LigneSondage, options: readonly LigneOption[]): Sondage {
  return {
    ...ligne,
    id: ligne.id as IdSondage,
    artisteId: ligne.artisteId as IdCompte,
    options: options.toSorted((a, b) => a.position - b.position).map(versOption),
  };
}

/** Clos (R2) : à la main, ou parce que la date de clôture est passée. */
function estClos(maintenant: Date): SQL | undefined {
  return or(
    sql`${sondages.closLe} is not null`,
    and(sql`${sondages.clotureLe} is not null`, lte(sondages.clotureLe, maintenant)),
  );
}

function estOuvert(maintenant: Date): SQL | undefined {
  return and(
    isNull(sondages.closLe),
    or(isNull(sondages.clotureLe), gt(sondages.clotureLe, maintenant)),
  );
}

export class DepotSondagesDrizzle implements DepotSondages {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(sondage: Sondage): Promise<void> {
    const { options, ...colonnes } = sondage;
    // Le sondage et ses options ensemble, ou rien (point de sauvegarde dans une transaction).
    await this.executeur.transaction(async (transaction) => {
      await transaction.insert(sondages).values(colonnes);
      await transaction.insert(optionsSondage).values(
        options.map((option, position) => ({
          id: option.id,
          sondageId: sondage.id,
          position,
          libelle: option.libelle,
          versionId: option.cible.type === "version" ? option.cible.versionId : null,
          sonId: option.cible.type === "extrait" ? option.cible.sonId : null,
          debutMs: option.cible.type === "extrait" ? option.cible.debutMs : null,
          finMs: option.cible.type === "extrait" ? option.cible.finMs : null,
        })),
      );
    });
  }

  async trouverParId(id: IdSondage): Promise<Sondage | null> {
    const [ligne] = await this.executeur.select().from(sondages).where(eq(sondages.id, id));
    if (ligne === undefined) return null;
    const options = await this.executeur
      .select()
      .from(optionsSondage)
      .where(eq(optionsSondage.sondageId, id));
    return versSondage(ligne, options);
  }

  async lister(
    artisteId: IdCompte,
    statut: StatutSondage | undefined,
    maintenant: Date,
    page: Page,
  ): Promise<PageDe<ResumeSondage>> {
    const conditions = and(
      eq(sondages.artisteId, artisteId),
      statut === undefined
        ? undefined
        : statut === "clos"
          ? estClos(maintenant)
          : estOuvert(maintenant),
    );
    const [lignes, [total]] = await Promise.all([
      this.executeur
        .select({
          ligne: sondages,
          votants: sql<number>`(select count(*) from ${votes} where ${votes.sondageId} = ${sondages.id})::int`,
        })
        .from(sondages)
        .where(conditions)
        .orderBy(desc(sondages.creeLe), desc(sondages.id))
        .limit(page.limit)
        .offset((page.page - 1) * page.limit),
      this.executeur.select({ total: count() }).from(sondages).where(conditions),
    ]);
    const options =
      lignes.length === 0
        ? []
        : await this.executeur
            .select()
            .from(optionsSondage)
            .where(
              inArray(
                optionsSondage.sondageId,
                lignes.map(({ ligne }) => ligne.id),
              ),
            )
            .orderBy(asc(optionsSondage.position));
    return {
      elements: lignes.map(({ ligne, votants }) => ({
        sondage: versSondage(
          ligne,
          options.filter((option) => option.sondageId === ligne.id),
        ),
        votants,
      })),
      total: total?.total ?? 0,
    };
  }

  async clore(id: IdSondage, closLe: Date): Promise<boolean> {
    const modifies = await this.executeur
      .update(sondages)
      .set({ closLe })
      .where(and(eq(sondages.id, id), isNull(sondages.closLe)))
      .returning({ id: sondages.id });
    return modifies.length > 0;
  }
}

function duVotant(votant: Votant): SQL | undefined {
  if (votant.compteId !== null) return eq(votes.compteId, votant.compteId);
  if (votant.inviteId !== null) return eq(votes.inviteId, votant.inviteId);
  return undefined;
}

export class DepotVotesDrizzle implements DepotVotes {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(vote: Vote): Promise<void> {
    try {
      await this.executeur.insert(votes).values(vote);
    } catch (erreur) {
      // R1 : l'unicité est tenue par la base, même sous deux votes simultanés.
      if (
        violeUnicite(erreur, "votes_un_par_compte") ||
        violeUnicite(erreur, "votes_un_par_invite")
      ) {
        throw new DejaVote();
      }
      throw erreur;
    }
  }

  async trouver(sondageId: IdSondage, votant: Votant): Promise<Vote | null> {
    const condition = duVotant(votant);
    if (condition === undefined) return null;
    const [ligne] = await this.executeur
      .select()
      .from(votes)
      .where(and(eq(votes.sondageId, sondageId), condition));
    return ligne === undefined
      ? null
      : {
          ...ligne,
          sondageId: ligne.sondageId as IdSondage,
          optionId: ligne.optionId as IdOption,
          compteId: ligne.compteId as IdCompte | null,
          inviteId: ligne.inviteId as IdInvite | null,
        };
  }

  async changer(vote: Vote): Promise<void> {
    await this.executeur
      .update(votes)
      .set({ optionId: vote.optionId, voteLe: vote.voteLe })
      .where(and(eq(votes.sondageId, vote.sondageId), duVotant(vote)));
  }

  async compter(sondageId: IdSondage): Promise<ReadonlyMap<IdOption, number>> {
    const lignes = await this.executeur
      .select({ optionId: votes.optionId, votes: count() })
      .from(votes)
      .where(eq(votes.sondageId, sondageId))
      .groupBy(votes.optionId);
    return new Map(lignes.map((ligne) => [ligne.optionId as IdOption, ligne.votes]));
  }
}
