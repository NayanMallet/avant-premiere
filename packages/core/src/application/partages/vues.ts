import { PartageInconnu, RessourceIntrouvable } from "../../domain/erreurs.js";
import { statutPartage } from "../../domain/partages/partage.js";

import type { Partage, StatutPartage } from "../../domain/partages/partage.js";
import type { Identite } from "../identite.js";
import type { DepotPartages } from "../ports/depots.js";
import type { AdressesWeb, ChiffreurJetons, GenerateurJetons } from "../ports/services.js";

/** Un partage vu par son artiste : le jeton en clair, pour recopier le lien. */
export interface VuePartage {
  readonly partage: Partage;
  readonly jeton: string;
  readonly url: string;
  readonly statut: StatutPartage;
}

export interface DependancesVuePartage {
  readonly chiffreur: ChiffreurJetons;
  readonly adresses: AdressesWeb;
}

export function vuePartage(
  dependances: DependancesVuePartage,
  partage: Partage,
  maintenant: Date,
): VuePartage {
  const jeton = dependances.chiffreur.dechiffrer(partage.jetonChiffre);
  return {
    partage,
    jeton,
    url: dependances.adresses.lienPartage(jeton),
    statut: statutPartage(partage, maintenant),
  };
}

/** Le partage désigné par un jeton, quel que soit son état ; sinon 404 partage-inconnu. */
export async function partageDuJeton(
  dependances: { readonly partages: DepotPartages; readonly jetons: GenerateurJetons },
  jeton: string,
): Promise<Partage> {
  const partage = await dependances.partages.trouverParEmpreinte(
    dependances.jetons.empreinte(jeton),
  );
  if (partage === null) throw new PartageInconnu();
  return partage;
}

/**
 * Le partage, s'il appartient à la personne connectée et qu'elle ne l'a pas
 * supprimé (ligne 87). Sinon le même 404 que pour un jeton inconnu : rien ne
 * dit qu'il existe (OWASP API1).
 */
export async function partageDuProprietaire(
  dependances: { readonly partages: DepotPartages; readonly jetons: GenerateurJetons },
  identite: Identite,
  jeton: string,
): Promise<Partage> {
  const partage = await partageDuJeton(dependances, jeton);
  if (partage.artisteId !== identite.compte?.id || partage.masqueLe !== null) {
    throw new PartageInconnu();
  }
  return partage;
}

/** Un sondage ne se partage pas seul (écart M4b) : son identifiant ne désigne rien ici. */
export function cibleInexistante(): never {
  throw new RessourceIntrouvable();
}
