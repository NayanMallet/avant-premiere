import { and, count, eq, gte } from "drizzle-orm";

import { invites } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotInvites,
  IdCompte,
  IdInvite,
  IdPartage,
  Invite,
  Prenom,
} from "@avant-premiere/core";

type LigneInvite = typeof invites.$inferSelect;

function versInvite(ligne: LigneInvite): Invite {
  return {
    ...ligne,
    id: ligne.id as IdInvite,
    partageId: ligne.partageId as IdPartage,
    prenom: ligne.prenom as Prenom | null,
    compteId: ligne.compteId as IdCompte | null,
  };
}

export class DepotInvitesDrizzle implements DepotInvites {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(invite: Invite): Promise<void> {
    await this.executeur.insert(invites).values(invite);
  }

  async trouverParId(id: IdInvite): Promise<Invite | null> {
    const [ligne] = await this.executeur.select().from(invites).where(eq(invites.id, id));
    return ligne === undefined ? null : versInvite(ligne);
  }

  async trouverParEmpreinte(empreinteJeton: string): Promise<Invite | null> {
    const [ligne] = await this.executeur
      .select()
      .from(invites)
      .where(eq(invites.empreinteJeton, empreinteJeton));
    return ligne === undefined ? null : versInvite(ligne);
  }

  async enregistrer(invite: Invite): Promise<void> {
    const { id, ...colonnes } = invite;
    await this.executeur.update(invites).set(colonnes).where(eq(invites.id, id));
  }

  async compterDepuis(partageId: IdPartage, depuis: Date): Promise<number> {
    const [ligne] = await this.executeur
      .select({ total: count() })
      .from(invites)
      .where(and(eq(invites.partageId, partageId), gte(invites.creeLe, depuis)));
    return ligne?.total ?? 0;
  }
}
