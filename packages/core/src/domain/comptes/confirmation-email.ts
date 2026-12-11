import type { LienConnexion } from "../sessions/lien-connexion.js";
import type { Email } from "../valeurs/email.js";

/**
 * Lignes 9 et 10 : la nouvelle adresse attend que son lien soit ouvert ;
 * l'ancienne reste active jusque-là. Le lien suit R18 comme un lien de
 * connexion : il sert une fois et vit 15 minutes.
 */
export interface ConfirmationEmail extends LienConnexion {
  readonly nouvelEmail: Email;
}
