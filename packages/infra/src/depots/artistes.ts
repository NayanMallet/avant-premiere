import { AdresseDejaPrise } from "@avant-premiere/core";
import { eq } from "drizzle-orm";

import { violeUnicite } from "../base/erreurs-pg.js";
import { artistes } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type {
  DepotArtistes,
  IdCompte,
  NouveauProfil,
  ProfilArtiste,
  Slug,
} from "@avant-premiere/core";

type LigneArtiste = typeof artistes.$inferSelect;

function versProfil(ligne: LigneArtiste): ProfilArtiste {
  return { ...ligne, compteId: ligne.compteId as IdCompte, slug: ligne.slug as Slug };
}

export class DepotArtistesDrizzle implements DepotArtistes {
  constructor(private readonly executeur: Executeur) {}

  async ajouterAvecAdresseLibre(
    profil: NouveauProfil,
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

  async trouverParSlug(slug: Slug): Promise<ProfilArtiste | null> {
    const [ligne] = await this.executeur.select().from(artistes).where(eq(artistes.slug, slug));
    return ligne === undefined ? null : versProfil(ligne);
  }

  /** R19 : l'unicité de l'adresse est tenue par la base, même sous concurrence. */
  async enregistrer(profil: ProfilArtiste): Promise<void> {
    const { compteId, ...colonnes } = profil;
    try {
      await this.executeur
        .update(artistes)
        .set({ ...colonnes, genres: [...colonnes.genres], liens: [...colonnes.liens] })
        .where(eq(artistes.compteId, compteId));
    } catch (erreur) {
      if (violeUnicite(erreur, "artistes_slug_unique")) throw new AdresseDejaPrise(profil.slug);
      throw erreur;
    }
  }
}
