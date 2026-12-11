import type {
  DepotConfirmationsEmail,
  DepotLiensConnexion,
  DepotSessions,
} from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";

/**
 * Tâche planifiée (RGPD, durées de conservation) : une session expirée n'était
 * effacée que si son cookie revenait ; un lien de connexion ou de confirmation
 * restait en base après ses 15 minutes. Chaque nuit, tout ce qui est périmé part.
 */
export class EffacerJetonsPerimes {
  constructor(
    private readonly dependances: {
      readonly sessions: DepotSessions;
      readonly liensConnexion: DepotLiensConnexion;
      readonly confirmationsEmail: DepotConfirmationsEmail;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(): Promise<number> {
    const { sessions, liensConnexion, confirmationsEmail, horloge } = this.dependances;
    const maintenant = horloge.maintenant();
    const effaces = await Promise.all([
      sessions.supprimerExpirees(maintenant),
      liensConnexion.supprimerExpires(maintenant),
      confirmationsEmail.supprimerExpirees(maintenant),
    ]);
    return effaces.reduce((total, nombre) => total + nombre, 0);
  }
}
