import type { FichierArchive } from "../../domain/exports/contenu.js";
import type { ObjetMesure } from "../../domain/stockage/stockage.js";
import type {
  Identifiants,
  IdExport,
  IdVersion,
  TypeIdentifiant,
} from "../../domain/valeurs/identifiants.js";
import type { MotDePasse } from "../../domain/valeurs/mot-de-passe.js";
import type { NomTache } from "../taches.js";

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

/**
 * Copie chiffrée d'un jeton qu'il faut pouvoir remontrer (le lien d'un partage,
 * ADR 0014) : chiffrement authentifié, clé hors de la base.
 */
export interface ChiffreurJetons {
  chiffrer(jeton: string): string;
  dechiffrer(chiffre: string): string;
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
  /** Ligne 9 : le lien part vers la nouvelle adresse, pour prouver qu'elle est à la personne. */
  envoyerConfirmationEmail(message: MessageLienConnexion): Promise<void>;
  /** Ligne 17 : l'archive est prête ; le lien mène aux réglages, qui signent l'URL. */
  envoyerExportPret(message: MessageLienConnexion): Promise<void>;
}

/** Fabrique les adresses de l'application web citées dans les e-mails. */
export interface AdressesWeb {
  lienConnexion(jeton: string): string;
  confirmationEmail(jeton: string): string;
  /** Le lien à envoyer aux proches (écran 1). */
  lienPartage(jeton: string): string;
  /** La section « Données et compte » des réglages (écran 12), qui suit l'export. */
  exportDonnees(id: IdExport): string;
}

/**
 * Un fichier reçu, posé sur le disque de l'adaptateur. Le cœur ne le lit
 * jamais : il ne voit que sa taille et ses premiers octets (signature).
 */
export interface FichierLocal {
  /** Référence opaque pour les autres adaptateurs (chemin temporaire). */
  readonly reference: string;
  readonly taille: number;
  readonly entete: Uint8Array;
  /** Toujours appelé, même en cas d'erreur : aucun fichier temporaire ne reste. */
  supprimer(): Promise<void>;
}

export interface ReceptionFichiers {
  /**
   * Écrit le flux sur disque sans jamais le garder entier en mémoire.
   * @throws FichierTropLourd dès que `tailleMaxOctets` est dépassée, pendant le flux.
   */
  recevoir(contenu: AsyncIterable<Uint8Array>, tailleMaxOctets: number): Promise<FichierLocal>;
}

export interface UrlSignee {
  readonly url: string;
  readonly expireLe: Date;
}

/** Stockage objet compatible S3, bucket privé : on ne lit que par URL signée. */
export interface StockageFichiers {
  deposer(cle: string, fichier: FichierLocal, typeMime: string): Promise<void>;
  deposerOctets(cle: string, octets: Uint8Array, typeMime: string): Promise<void>;
  telecharger(cle: string): Promise<FichierLocal>;
  /** URL de lecture valable 5 minutes. */
  urlSignee(cle: string): Promise<UrlSignee>;
  /** Supprime tout ce qui commence par `prefixe` (le dossier d'un son). */
  supprimerDossier(prefixe: string): Promise<void>;
  /** Les objets dont la clé commence par `prefixe`, avec leur taille (ligne 15). */
  mesurer(prefixe: string): Promise<readonly ObjetMesure[]>;
}

export interface AnalyseurAudio {
  /**
   * Durée lue par ffprobe, avec un délai maximal.
   * @throws FormatAudioNonSupporte si le fichier ne se décode pas.
   */
  dureeMs(fichier: FichierLocal): Promise<number>;
}

/** Travaux du worker (jalon M2) : conversion et forme d'onde. */
export interface TraitementAudio {
  /** Copie d'écoute AAC dans un conteneur M4A, sans toucher au mix. */
  convertirPourEcoute(source: FichierLocal): Promise<FichierLocal>;
  /** Échantillons PCM 16 bits mono, à la fréquence demandée. */
  echantillonsMono(source: FichierLocal, frequence: number): Promise<Int16Array>;
}

export interface TacheVersion {
  readonly versionId: IdVersion;
}

export interface TacheExport {
  readonly exportId: IdExport;
}

/** File de tâches (pg-boss) : le travail lourd sort du cycle de la requête. */
export interface FileDeTaches {
  publier(nom: NomTache, donnees: TacheVersion): Promise<void>;
  publierExport(donnees: TacheExport): Promise<void>;
}

/** Fabrique l'archive ZIP de l'export à partir de fichiers en mémoire. */
export interface Archiveur {
  zipper(fichiers: readonly FichierArchive[]): Promise<Uint8Array>;
}
