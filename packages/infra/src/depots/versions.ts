import { asc, eq } from "drizzle-orm";

import { versions } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { DepotVersions, IdSon, IdVersion, Version } from "@avant-premiere/core";

type LigneVersion = typeof versions.$inferSelect;

function versVersion(ligne: LigneVersion): Version {
  return { ...ligne, id: ligne.id as IdVersion, sonId: ligne.sonId as IdSon };
}

export class DepotVersionsDrizzle implements DepotVersions {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(version: Version): Promise<void> {
    await this.executeur.insert(versions).values(version);
  }

  async trouverParId(id: IdVersion): Promise<Version | null> {
    const [ligne] = await this.executeur.select().from(versions).where(eq(versions.id, id));
    return ligne === undefined ? null : versVersion(ligne);
  }

  async listerDuSon(sonId: IdSon): Promise<readonly Version[]> {
    const lignes = await this.executeur
      .select()
      .from(versions)
      .where(eq(versions.sonId, sonId))
      .orderBy(asc(versions.position), asc(versions.ajouteeLe));
    return lignes.map(versVersion);
  }

  async enregistrer(version: Version): Promise<void> {
    const { id, ...colonnes } = version;
    await this.executeur.update(versions).set(colonnes).where(eq(versions.id, id));
  }

  async supprimer(id: IdVersion): Promise<void> {
    await this.executeur.delete(versions).where(eq(versions.id, id));
  }
}
