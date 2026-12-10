import { EmailDejaUtilise } from "@avant-premiere/core";
import { and, eq, isNotNull, lte } from "drizzle-orm";

import { violeUnicite } from "../base/erreurs-pg.js";
import { comptes } from "../base/schema.js";

import type { Executeur } from "../base/client.js";
import type { Compte, DepotComptes, Email, IdCompte, Prenom } from "@avant-premiere/core";

type LigneCompte = typeof comptes.$inferSelect;

function versCompte(ligne: LigneCompte): Compte {
  return {
    ...ligne,
    id: ligne.id as IdCompte,
    email: ligne.email as Email,
    prenom: ligne.prenom as Prenom,
  };
}

export class DepotComptesDrizzle implements DepotComptes {
  constructor(private readonly executeur: Executeur) {}

  async ajouter(compte: Compte): Promise<void> {
    try {
      await this.executeur.insert(comptes).values(compte);
    } catch (erreur) {
      if (violeUnicite(erreur, "comptes_email_unique")) throw new EmailDejaUtilise();
      throw erreur;
    }
  }

  async trouverParId(id: IdCompte): Promise<Compte | null> {
    const [ligne] = await this.executeur.select().from(comptes).where(eq(comptes.id, id));
    return ligne === undefined ? null : versCompte(ligne);
  }

  async trouverParEmail(email: Email): Promise<Compte | null> {
    const [ligne] = await this.executeur.select().from(comptes).where(eq(comptes.email, email));
    return ligne === undefined ? null : versCompte(ligne);
  }

  async enregistrer(compte: Compte): Promise<void> {
    const { id, ...colonnes } = compte;
    await this.executeur.update(comptes).set(colonnes).where(eq(comptes.id, id));
  }

  async listerSuppressionsEchues(maintenant: Date): Promise<readonly Compte[]> {
    const lignes = await this.executeur
      .select()
      .from(comptes)
      .where(
        and(isNotNull(comptes.suppressionPrevueLe), lte(comptes.suppressionPrevueLe, maintenant)),
      );
    return lignes.map(versCompte);
  }

  async supprimer(id: IdCompte): Promise<void> {
    await this.executeur.delete(comptes).where(eq(comptes.id, id));
  }
}
