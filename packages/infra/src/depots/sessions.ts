import { and, eq, lt, ne } from "drizzle-orm";

import { sessions } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { DepotSessions, IdCompte, IdSession, Session } from "@avant-premiere/core";

export class DepotSessionsDrizzle implements DepotSessions {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(session: Session): Promise<void> {
    await this.executeur.insert(sessions).values(session);
  }

  async trouverParEmpreinte(empreinteJeton: string): Promise<Session | null> {
    const [ligne] = await this.executeur
      .select()
      .from(sessions)
      .where(eq(sessions.empreinteJeton, empreinteJeton));
    if (ligne === undefined) return null;
    return { ...ligne, id: ligne.id as IdSession, compteId: ligne.compteId as IdCompte };
  }

  async prolonger(id: IdSession, expireLe: Date): Promise<void> {
    await this.executeur.update(sessions).set({ expireLe }).where(eq(sessions.id, id));
  }

  async supprimer(id: IdSession): Promise<void> {
    await this.executeur.delete(sessions).where(eq(sessions.id, id));
  }

  async supprimerAutres(compteId: IdCompte, sauf: IdSession): Promise<void> {
    await this.executeur
      .delete(sessions)
      .where(and(eq(sessions.compteId, compteId), ne(sessions.id, sauf)));
  }

  async supprimerExpirees(avant: Date): Promise<number> {
    const effacees = await this.executeur
      .delete(sessions)
      .where(lt(sessions.expireLe, avant))
      .returning({ id: sessions.id });
    return effacees.length;
  }
}
