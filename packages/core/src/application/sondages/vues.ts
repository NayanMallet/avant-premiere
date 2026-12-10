import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { lettreOption, ordrePourVotant, statutSondage } from "../../domain/sondages/sondage.js";
import { votantDe } from "../commentaires/avis.js";

import type { CibleOption, Sondage, StatutSondage, Vote } from "../../domain/sondages/sondage.js";
import type { IdCompte, IdOption, IdSondage } from "../../domain/valeurs/identifiants.js";
import type { AccesSondage } from "../avis/acces.js";
import type { Identite } from "../identite.js";
import type { DepotSondages, DepotVotes, Votant } from "../ports/depots.js";

/** Une option telle que la voit une personne : renommée A, B… en aveugle. */
export interface VueOption {
  readonly id: IdOption;
  readonly libelle: string;
  readonly cible: CibleOption;
}

export interface VueSondage {
  readonly sondage: Sondage;
  readonly statut: StatutSondage;
  readonly options: readonly VueOption[];
  readonly proprietaire: boolean;
  /** Le vote de la personne, s'il existe (pour « Changer mon vote »). */
  readonly vote: Vote | null;
  /** R3 : l'artiste toujours ; un votant après son vote si `apres_vote`. */
  readonly resultatsVisibles: boolean;
}

/**
 * L'ordre et les noms des options pour cette personne. En aveugle, chaque
 * votant voit son propre ordre, stable d'une visite à l'autre, et des lettres
 * à la place des libellés : personne ne vote pour « le mix de la veille ».
 */
export function optionsPour(
  sondage: Sondage,
  proprietaire: boolean,
  votant: Votant | null,
): readonly VueOption[] {
  if (proprietaire || !sondage.aveugle) return sondage.options;
  const graine = votant?.compteId ?? votant?.inviteId ?? "";
  return ordrePourVotant(sondage.options, graine).map((option, index) => ({
    ...option,
    libelle: `Option ${lettreOption(index)}`,
  }));
}

export async function vueSondage(
  votes: DepotVotes,
  acces: AccesSondage,
  identite: Identite,
  maintenant: Date,
): Promise<VueSondage> {
  const { sondage, proprietaire } = acces;
  const votant = votantDe(identite);
  const vote = proprietaire || votant === null ? null : await votes.trouver(sondage.id, votant);
  return {
    sondage,
    statut: statutSondage(sondage, maintenant),
    options: optionsPour(sondage, proprietaire, votant),
    proprietaire,
    vote,
    resultatsVisibles:
      proprietaire || (sondage.resultatsVisibles === "apres_vote" && vote !== null),
  };
}

/** Le nombre de votants : un vote par personne (R1), donc la somme des votes. */
export function totalVotes(compte: ReadonlyMap<IdOption, number>): number {
  let total = 0;
  for (const votes of compte.values()) total += votes;
  return total;
}

/** Le sondage, s'il appartient à l'artiste connecté ; sinon 404 (OWASP API1). */
export async function sondageDuProprietaire(
  sondages: DepotSondages,
  identite: Identite,
  id: IdSondage,
): Promise<Sondage & { readonly artisteId: IdCompte }> {
  const sondage = await sondages.trouverParId(id);
  if (sondage === null || sondage.artisteId !== identite.compte?.id) {
    throw new RessourceIntrouvable();
  }
  return sondage;
}
