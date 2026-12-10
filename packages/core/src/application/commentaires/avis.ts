import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Acces } from "../avis/acces.js";
import type { Identite } from "../identite.js";
import type { Votant, DepotCommentaires, DepotVotes } from "../ports/depots.js";

/** Le votant d'une requête : le compte s'il y a une session, sinon l'invité. */
export function votantDe(identite: Identite): Votant | null {
  if (identite.compte !== null) return { compteId: identite.compte.id, inviteId: null };
  if (identite.invite !== null) return { compteId: null, inviteId: identite.invite.id };
  return null;
}

/**
 * R4 : avec l'avis à l'aveugle, les avis des autres restent masqués tant que
 * la personne n'a ni commenté ce son ni voté au sondage de son partage.
 */
export async function avisMasques(
  depots: { readonly commentaires: DepotCommentaires; readonly votes: DepotVotes },
  acces: Acces,
  sonId: IdSon,
  identite: Identite,
): Promise<boolean> {
  if (acces.proprietaire || acces.partage?.aveugle !== true) return false;
  const votant = votantDe(identite);
  if (votant === null) return true;
  if (await depots.commentaires.aCommente(sonId, votant)) return false;
  const sondageId = acces.partage.sondageId;
  return sondageId === null || (await depots.votes.trouver(sondageId, votant)) === null;
}
