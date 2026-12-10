import { and, eq } from "drizzle-orm";

import { ecoutes, segmentsEcoute } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotEcoutes,
  DepotSegments,
  Ecoute,
  IdCompte,
  IdEcoute,
  IdInvite,
  IdPartage,
  IdSon,
  IdVersion,
  ResultatSegment,
  Segment,
} from "@avant-premiere/core";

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
