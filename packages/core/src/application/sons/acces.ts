import { AccesRefuse, RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerCompte } from "../identite.js";

import type { Son } from "../../domain/sons/son.js";
import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Version } from "../../domain/versions/version.js";
import type { CompteConnecte, Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";

/** Créer un son ou un projet est réservé aux artistes (OWASP API5). */
export function exigerArtiste(
  identite: Identite,
  detail = "Seul un compte d'artiste peut importer des sons.",
): CompteConnecte {
  const compte = exigerCompte(identite);
  if (compte.role !== "artiste") throw new AccesRefuse(detail);
  return compte;
}

/**
 * Le son, s'il appartient à la personne connectée. Sinon 404, jamais 403 :
 * on ne révèle pas qu'un son privé existe (R11, OWASP API1).
 */
export async function sonDuProprietaire(
  sons: DepotSons,
  identite: Identite,
  id: IdSon,
): Promise<Son> {
  const son = await sons.trouverParId(id);
  if (son === null || son.artisteId !== identite.compte?.id) {
    throw new RessourceIntrouvable();
  }
  return son;
}

export interface VersionEtSon {
  readonly version: Version;
  readonly son: Son;
}

export async function versionDuProprietaire(
  depots: { readonly sons: DepotSons; readonly versions: DepotVersions },
  identite: Identite,
  id: IdVersion,
): Promise<VersionEtSon> {
  const version = await depots.versions.trouverParId(id);
  if (version === null) throw new RessourceIntrouvable();
  const son = await sonDuProprietaire(depots.sons, identite, version.sonId);
  return { version, son };
}
