import type { Email } from "../valeurs/email.js";
import type { IdDemande, IdPartage } from "../valeurs/identifiants.js";
import type { Prenom } from "../valeurs/prenom.js";

/**
 * « Demander un nouveau lien » (écran 13) : un proche dont le lien ne donne
 * plus accès laisse son prénom et son adresse ; l'artiste décide (ligne 59).
 */
export interface DemandeLien {
  readonly id: IdDemande;
  readonly partageId: IdPartage;
  readonly prenom: Prenom;
  readonly email: Email;
  readonly demandeeLe: Date;
}
