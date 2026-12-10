import { RessourceIntrouvable } from "../../domain/erreurs.js";

import type { Projet } from "../../domain/projets/projet.js";
import type { IdProjet } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotProjets } from "../ports/depots.js";

/** Le projet, s'il appartient à la personne connectée ; sinon 404 (OWASP API1). */
export async function projetDuProprietaire(
  projets: DepotProjets,
  identite: Identite,
  id: IdProjet,
): Promise<Projet> {
  const projet = await projets.trouverParId(id);
  if (projet === null || projet.artisteId !== identite.compte?.id) {
    throw new RessourceIntrouvable();
  }
  return projet;
}
