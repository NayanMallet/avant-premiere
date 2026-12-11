import { ValeursInvalides } from "../erreurs.js";

import type { Email } from "../valeurs/email.js";
import type { IdCompte } from "../valeurs/identifiants.js";
import type { Prenom } from "../valeurs/prenom.js";

export const ROLES = ["artiste", "auditeur"] as const;
export type Role = (typeof ROLES)[number];

export const LANGUES = ["fr", "en", "es"] as const;
export type Langue = (typeof LANGUES)[number];

export const LANGUE_PAR_DEFAUT: Langue = "fr";

export interface Compte {
  readonly id: IdCompte;
  readonly email: Email;
  readonly prenom: Prenom;
  readonly role: Role;
  readonly langue: Langue;
  /** Empreinte argon2id ; null pour un auditeur, qui se connecte par lien e-mail. */
  readonly motDePasseHache: string | null;
  readonly creeLe: Date;
  readonly suppressionPrevueLe: Date | null;
}

/**
 * Un artiste se connecte par mot de passe ; un auditeur par lien e-mail
 * seulement (contrat, ligne 1) : le mot de passe est obligatoire pour l'un,
 * interdit pour l'autre.
 */
export function verifierMotDePassePourRole(role: Role, motDePasseFourni: boolean): void {
  if (role === "artiste" && !motDePasseFourni) {
    throw ValeursInvalides.surChamp(
      "/motDePasse",
      "Choisis un mot de passe pour ton compte d'artiste.",
    );
  }
  if (role === "auditeur" && motDePasseFourni) {
    throw ValeursInvalides.surChamp(
      "/motDePasse",
      "Un compte d'auditeur n'a pas de mot de passe : il se connecte par lien e-mail.",
    );
  }
}

export interface ModificationsCompte {
  readonly prenom?: Prenom;
  readonly langue?: Langue;
}

export function modifierCompte(compte: Compte, modifications: ModificationsCompte): Compte {
  return {
    ...compte,
    prenom: modifications.prenom ?? compte.prenom,
    langue: modifications.langue ?? compte.langue,
  };
}

/** R17 : le compte est effacé 30 jours après la demande ; d'ici là, tout est annulable. */
export const DELAI_SUPPRESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const MOT_CONFIRMATION_SUPPRESSION = "SUPPRIMER";
/** Motif posé sur les liens coupés par la demande : seuls ceux-là reviennent à l'annulation. */
export const MOTIF_SUPPRESSION_COMPTE = "Compte en cours de suppression.";

export function dateDemandeSuppression(compte: Pick<Compte, "suppressionPrevueLe">): Date | null {
  const prevue = compte.suppressionPrevueLe;
  return prevue === null ? null : new Date(prevue.getTime() - DELAI_SUPPRESSION_MS);
}
