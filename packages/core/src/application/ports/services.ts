import type { Identifiants, TypeIdentifiant } from "../../domain/valeurs/identifiants.js";
import type { MotDePasse } from "../../domain/valeurs/mot-de-passe.js";

export interface Horloge {
  maintenant(): Date;
}

export interface GenerateurIds {
  /** Un TypeID neuf, préfixé selon le type de ressource. */
  generer<T extends TypeIdentifiant>(type: T): Identifiants[T];
}

/** Jetons secrets : aléa cryptographique, encodé en base64url. */
export interface GenerateurJetons {
  generer(octets: number): string;
  /** Empreinte stockée à la place du jeton (SHA-256) : une fuite de la base ne donne aucun jeton. */
  empreinte(jeton: string): string;
}

export interface HacheurMotDePasse {
  hacher(motDePasse: MotDePasse): Promise<string>;
  verifier(motDePasse: string, empreinte: string): Promise<boolean>;
  /**
   * Une vérification factice, au même coût : un e-mail inconnu prend autant de
   * temps qu'un mauvais mot de passe (pas d'énumération par le temps de réponse).
   */
  verifierFactice(motDePasse: string): Promise<void>;
}

export interface MessageLienConnexion {
  readonly destinataire: string;
  readonly prenom: string;
  readonly url: string;
  readonly expireLe: Date;
}

export interface Messagerie {
  envoyerLienConnexion(message: MessageLienConnexion): Promise<void>;
}

/** Fabrique les adresses de l'application web citées dans les e-mails. */
export interface AdressesWeb {
  lienConnexion(jeton: string): string;
}
