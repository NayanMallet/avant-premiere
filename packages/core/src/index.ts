/**
 * API publique du cœur métier : ce que les applications (api, worker) et les
 * adaptateurs (infra) ont le droit d'importer.
 */
export * from "./domain/erreurs.js";
export * from "./domain/comptes/compte.js";
export * from "./domain/invites/invite.js";
export * from "./domain/partages/partage.js";
export * from "./domain/sessions/lien-connexion.js";
export * from "./domain/sessions/session.js";
export * from "./domain/valeurs/email.js";
export * from "./domain/valeurs/identifiants.js";
export * from "./domain/valeurs/mot-de-passe.js";
export * from "./domain/valeurs/prenom.js";

export * from "./application/identite.js";
export type * from "./application/ports/depots.js";
export type * from "./application/ports/services.js";

export * from "./application/comptes/creer-compte.js";
export * from "./application/comptes/lire-mon-compte.js";
export * from "./application/comptes/modifier-mon-compte.js";
export * from "./application/invites/creer-invite.js";
export * from "./application/invites/modifier-mon-invite.js";
export type * from "./application/sessions/demarrer-session.js";
export * from "./application/sessions/demander-lien-connexion.js";
export * from "./application/sessions/fermer-session.js";
export * from "./application/sessions/identifier.js";
export * from "./application/sessions/ouvrir-session.js";
export * from "./application/sessions/utiliser-lien-connexion.js";
