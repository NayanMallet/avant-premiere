import { NonAuthentifie } from "../../domain/erreurs.js";
import { exigerCompte } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Slug } from "../../domain/valeurs/slug.js";
import type { Identite } from "../identite.js";
import type { DepotArtistes, DepotComptes } from "../ports/depots.js";

export interface MonCompte extends Compte {
  /** L'adresse de la page de l'artiste (écran 11) ; null pour un auditeur (écart M6d). */
  readonly artiste: { readonly slug: Slug; readonly nomScene: string } | null;
}

/** Contrat, ligne 6 : lire mon compte, avec l'adresse de ma page d'artiste. */
export class LireMonCompte {
  constructor(
    private readonly dependances: {
      readonly comptes: DepotComptes;
      readonly artistes: DepotArtistes;
    },
  ) {}

  async executer(identite: Identite): Promise<MonCompte> {
    const { comptes, artistes } = this.dependances;
    const compte = await comptes.trouverParId(exigerCompte(identite).id);
    if (compte === null) throw new NonAuthentifie();
    const profil = await artistes.trouverParCompte(compte.id);
    return {
      ...compte,
      artiste: profil === null ? null : { slug: profil.slug, nomScene: profil.nomScene },
    };
  }
}
