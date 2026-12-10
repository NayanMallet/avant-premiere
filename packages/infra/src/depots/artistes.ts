import { eq } from "drizzle-orm";

import { artistes } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { DepotArtistes, IdCompte, ProfilArtiste, Slug } from "@avant-premiere/core";

type LigneArtiste = typeof artistes.$inferSelect;

function versProfil(ligne: LigneArtiste): ProfilArtiste {
  return { ...ligne, compteId: ligne.compteId as IdCompte, slug: ligne.slug as Slug };
}

export class DepotArtistesDrizzle implements DepotArtistes {
  constructor(private readonly executeur: Executeur) {}

  async ajouterAvecAdresseLibre(
    profil: Omit<ProfilArtiste, "slug">,
    adresses: readonly Slug[],
  ): Promise<ProfilArtiste> {
    for (const slug of adresses) {
      // « on conflict do nothing » : une adresse prise n'interrompt pas la transaction.
      const [ligne] = await this.executeur
        .insert(artistes)
        .values({ ...profil, slug })
        .onConflictDoNothing({ target: artistes.slug })
        .returning();
      if (ligne !== undefined) return versProfil(ligne);
    }
    throw new Error("Aucune adresse libre pour ce profil d'artiste.");
  }

  async trouverParCompte(compteId: IdCompte): Promise<ProfilArtiste | null> {
    const [ligne] = await this.executeur
      .select()
      .from(artistes)
      .where(eq(artistes.compteId, compteId));
    return ligne === undefined ? null : versProfil(ligne);
  }
}
