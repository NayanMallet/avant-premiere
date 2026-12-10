import { nouvelleExpiration, OCTETS_JETON_SESSION } from "../../domain/sessions/session.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Session } from "../../domain/sessions/session.js";
import type { DepotSessions } from "../ports/depots.js";
import type { GenerateurIds, GenerateurJetons, Horloge } from "../ports/services.js";

export interface DependancesSession {
  readonly sessions: DepotSessions;
  readonly horloge: Horloge;
  readonly ids: GenerateurIds;
  readonly jetons: GenerateurJetons;
}

export interface SessionOuverte {
  /** Le jeton en clair, à poser dans le cookie ; la base n'en garde que l'empreinte. */
  readonly jeton: string;
  readonly session: Session;
  readonly compte: Compte;
}

/**
 * Ouvre une session neuve et ferme celle que présentait la requête : le jeton
 * change à chaque connexion (pas de fixation de session).
 */
export async function demarrerSession(
  dependances: DependancesSession,
  compte: Compte,
  jetonSessionActuel: string | undefined,
): Promise<SessionOuverte> {
  const { sessions, horloge, ids, jetons } = dependances;
  if (jetonSessionActuel !== undefined) {
    const ancienne = await sessions.trouverParEmpreinte(jetons.empreinte(jetonSessionActuel));
    if (ancienne !== null) await sessions.supprimer(ancienne.id);
  }
  const maintenant = horloge.maintenant();
  const jeton = jetons.generer(OCTETS_JETON_SESSION);
  const session: Session = {
    id: ids.generer("session"),
    compteId: compte.id,
    empreinteJeton: jetons.empreinte(jeton),
    creeLe: maintenant,
    expireLe: nouvelleExpiration(maintenant),
  };
  await sessions.ajouter(session);
  return { jeton, session, compte };
}
