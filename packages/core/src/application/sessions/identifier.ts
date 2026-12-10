import {
  doitProlonger,
  nouvelleExpiration,
  sessionExpiree,
} from "../../domain/sessions/session.js";

import type { CompteConnecte, Identite, InviteReconnu } from "../identite.js";
import type { DepotComptes, DepotInvites, DepotSessions } from "../ports/depots.js";
import type { GenerateurJetons, Horloge } from "../ports/services.js";

export interface JetonsPresentes {
  readonly session?: string;
  readonly invite?: string;
}

/**
 * Reconnaît la personne derrière une requête à partir des jetons de ses
 * cookies. Un jeton inconnu ou expiré vaut absence de jeton : la garde de
 * chaque cas d'usage décide ensuite (401, ou 404 pour une ressource privée).
 */
export class Identifier {
  constructor(
    private readonly dependances: {
      readonly comptes: DepotComptes;
      readonly sessions: DepotSessions;
      readonly invites: DepotInvites;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(jetonsPresentes: JetonsPresentes): Promise<Identite> {
    const [compte, invite] = await Promise.all([
      this.compte(jetonsPresentes.session),
      this.invite(jetonsPresentes.invite),
    ]);
    return { compte, invite };
  }

  private async compte(jeton: string | undefined): Promise<CompteConnecte | null> {
    if (jeton === undefined) return null;
    const { sessions, comptes, horloge, jetons } = this.dependances;
    const session = await sessions.trouverParEmpreinte(jetons.empreinte(jeton));
    if (session === null) return null;
    const maintenant = horloge.maintenant();
    if (sessionExpiree(session, maintenant)) {
      await sessions.supprimer(session.id);
      return null;
    }
    const compte = await comptes.trouverParId(session.compteId);
    if (compte === null) return null;
    const connecte = { id: compte.id, role: compte.role, sessionId: session.id };
    if (!doitProlonger(session, maintenant)) {
      return { ...connecte, sessionExpireLe: session.expireLe, sessionProlongee: false };
    }
    const expireLe = nouvelleExpiration(maintenant);
    await sessions.prolonger(session.id, expireLe);
    return { ...connecte, sessionExpireLe: expireLe, sessionProlongee: true };
  }

  private async invite(jeton: string | undefined): Promise<InviteReconnu | null> {
    if (jeton === undefined) return null;
    const { invites, jetons } = this.dependances;
    const invite = await invites.trouverParEmpreinte(jetons.empreinte(jeton));
    return invite === null ? null : { id: invite.id };
  }
}
