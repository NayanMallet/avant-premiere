import { decalage } from "@avant-premiere/core";
import { and, asc, eq, sql } from "drizzle-orm";

import { ecoutes, segmentsEcoute } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotEcoutes,
  DepotSegments,
  Ecoute,
  ElementBibliotheque,
  IdCompte,
  IdEcoute,
  IdInvite,
  IdPartage,
  IdSon,
  IdVersion,
  Page,
  PageDe,
  ResultatSegment,
  Segment,
  Slug,
  TriBibliotheque,
  Votant,
} from "@avant-premiere/core";

interface LigneBibliotheque extends Record<string, unknown> {
  son_id: string;
  titre: string;
  slug: string;
  nom_scene: string;
  version_id: string;
  position_ms: number;
  ajoute_le: Date | string;
  total: string | number;
}

type LigneEcoute = typeof ecoutes.$inferSelect;

function versEcoute(ligne: LigneEcoute): Ecoute {
  return {
    ...ligne,
    id: ligne.id as IdEcoute,
    sonId: ligne.sonId as IdSon,
    versionId: ligne.versionId as IdVersion,
    partageId: ligne.partageId as IdPartage,
    compteId: ligne.compteId as IdCompte | null,
    inviteId: ligne.inviteId as IdInvite | null,
  };
}

export class DepotEcoutesDrizzle implements DepotEcoutes {
  constructor(private readonly executeur: Executeur) {}

  /**
   * Ligne 16 : la dernière écoute de chaque son (DISTINCT ON), datée de la
   * première ; écoutes du compte et de ses invités rattachés.
   */
  async bibliotheque(
    compteId: IdCompte,
    tri: TriBibliotheque,
    page: Page,
  ): Promise<PageDe<ElementBibliotheque>> {
    const sens = tri === "ajouteLe" ? sql`asc` : sql`desc`;
    const { rows } = await this.executeur.execute<LigneBibliotheque>(sql`
      with miennes as (
        select son_id, version_id, position_ms, ouverte_le from ecoutes
        where compte_id = ${compteId}
           or invite_id in (select id from invites where compte_id = ${compteId})
      ), par_son as (
        select distinct on (son_id) son_id, version_id, position_ms,
          min(ouverte_le) over (partition by son_id) as ajoute_le
        from miennes
        order by son_id, ouverte_le desc
      )
      select p.son_id, s.titre, a.slug, a.nom_scene, p.version_id, p.position_ms,
        p.ajoute_le, count(*) over () as total
      from par_son p
      join sons s on s.id = p.son_id
      join artistes a on a.compte_id = s.artiste_id
      order by p.ajoute_le ${sens}, p.son_id
      limit ${page.limit} offset ${decalage(page)}
    `);
    return {
      total: Number(rows[0]?.total ?? 0),
      elements: rows.map((ligne) => ({
        sonId: ligne.son_id as IdSon,
        titre: ligne.titre,
        artiste: { slug: ligne.slug as Slug, nomScene: ligne.nom_scene },
        reprise: { versionId: ligne.version_id as IdVersion, positionMs: ligne.position_ms },
        ajouteLe: new Date(ligne.ajoute_le),
      })),
    };
  }

  /** Écran 16 : les écoutes de la personne par ce lien, de la plus ancienne à la plus récente. */
  async duVotant(partageId: IdPartage, votant: Votant): Promise<readonly Ecoute[]> {
    const qui =
      votant.compteId === null
        ? eq(ecoutes.inviteId, votant.inviteId ?? "")
        : eq(ecoutes.compteId, votant.compteId);
    const lignes = await this.executeur
      .select()
      .from(ecoutes)
      .where(and(eq(ecoutes.partageId, partageId), qui))
      .orderBy(asc(ecoutes.ouverteLe), asc(ecoutes.id));
    return lignes.map(versEcoute);
  }

  async ajouter(ecoute: Ecoute): Promise<void> {
    await this.executeur.insert(ecoutes).values(ecoute);
  }

  async trouverParId(id: IdEcoute): Promise<Ecoute | null> {
    const [ligne] = await this.executeur.select().from(ecoutes).where(eq(ecoutes.id, id));
    return ligne === undefined ? null : versEcoute(ligne);
  }

  async enregistrer(ecoute: Ecoute): Promise<void> {
    const { id, versionId, positionMs, segmentSuivant } = ecoute;
    await this.executeur
      .update(ecoutes)
      .set({ versionId, positionMs, segmentSuivant })
      .where(eq(ecoutes.id, id));
  }
}

export class DepotSegmentsDrizzle implements DepotSegments {
  constructor(private readonly executeur: Executeur) {}

  async ajouterSiNouveau(segment: Segment): Promise<ResultatSegment> {
    // R13 : la clé primaire (écoute, numéro) arbitre, sans « vérifier puis insérer ».
    const inseres = await this.executeur
      .insert(segmentsEcoute)
      .values(segment)
      .onConflictDoNothing()
      .returning({ numero: segmentsEcoute.numero });
    if (inseres.length > 0) return { cree: true };
    const [existant] = await this.executeur
      .select()
      .from(segmentsEcoute)
      .where(
        and(
          eq(segmentsEcoute.ecouteId, segment.ecouteId),
          eq(segmentsEcoute.numero, segment.numero),
        ),
      );
    if (existant === undefined) throw new Error("Segment ni inséré ni trouvé.");
    return {
      cree: false,
      existant: {
        ...existant,
        ecouteId: existant.ecouteId as IdEcoute,
        versionId: existant.versionId as IdVersion,
      },
    };
  }
}
