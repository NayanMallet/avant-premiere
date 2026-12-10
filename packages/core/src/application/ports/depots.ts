import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Compte } from "../../domain/comptes/compte.js";
import type { Invite } from "../../domain/invites/invite.js";
import type { AccesPartage } from "../../domain/partages/partage.js";
import type { LienConnexion } from "../../domain/sessions/lien-connexion.js";
import type { Session } from "../../domain/sessions/session.js";
import type { Son, TriSons, Visibilite } from "../../domain/sons/son.js";
import type { Email } from "../../domain/valeurs/email.js";
import type {
  IdCompte,
  IdInvite,
  IdPartage,
  IdProjet,
  IdSession,
  IdSon,
  IdVersion,
} from "../../domain/valeurs/identifiants.js";
import type { Slug } from "../../domain/valeurs/slug.js";
import type { StatutTraitement, Version } from "../../domain/versions/version.js";
import type { Page, PageDe } from "../pagination.js";

/**
 * Ports de persistance, un par agrégat. Les unicités métier sont garanties par
 * la base : l'adaptateur traduit la violation de contrainte en erreur métier
 * (jamais de « vérifier puis insérer »).
 */
export interface DepotComptes {
  /** @throws EmailDejaUtilise si l'adresse est déjà prise. */
  ajouter(compte: Compte): Promise<void>;
  trouverParId(id: IdCompte): Promise<Compte | null>;
  trouverParEmail(email: Email): Promise<Compte | null>;
  enregistrer(compte: Compte): Promise<void>;
}

export interface DepotSessions {
  ajouter(session: Session): Promise<void>;
  trouverParEmpreinte(empreinteJeton: string): Promise<Session | null>;
  prolonger(id: IdSession, expireLe: Date): Promise<void>;
  supprimer(id: IdSession): Promise<void>;
}

export interface DepotLiensConnexion {
  ajouter(lien: LienConnexion): Promise<void>;
  trouverParEmpreinte(empreinteJeton: string): Promise<LienConnexion | null>;
  /**
   * Marque le lien utilisé s'il ne l'est pas encore, en une seule écriture
   * conditionnelle. Faux si une autre requête l'a utilisé entre-temps (R18).
   */
  marquerUtilise(empreinteJeton: string, maintenant: Date): Promise<boolean>;
}

export interface DepotInvites {
  ajouter(invite: Invite): Promise<void>;
  trouverParId(id: IdInvite): Promise<Invite | null>;
  trouverParEmpreinte(empreinteJeton: string): Promise<Invite | null>;
  enregistrer(invite: Invite): Promise<void>;
}

/** Lecture seule en M1 : les partages se créent à partir du jalon M3. */
export interface DepotPartages {
  trouverParEmpreinte(empreinteJeton: string): Promise<AccesPartage | null>;
  trouverParId(id: IdPartage): Promise<AccesPartage | null>;
}

export interface DepotArtistes {
  /**
   * Crée le profil avec la première adresse libre parmi `adresses` (la dernière
   * est toujours libre), sans « vérifier puis insérer ».
   */
  ajouterAvecAdresseLibre(
    profil: Omit<ProfilArtiste, "slug">,
    adresses: readonly Slug[],
  ): Promise<ProfilArtiste>;
  trouverParCompte(compteId: IdCompte): Promise<ProfilArtiste | null>;
}

export interface FiltresSons {
  readonly projetId?: IdProjet;
  readonly visibilite?: Visibilite;
  readonly statut?: StatutTraitement;
  /** Recherche dans le titre et les tags. */
  readonly recherche?: string;
  readonly tri: TriSons;
}

/** Une ligne de l'écran « Sons » : le son et l'état de sa version principale. */
export interface ResumeSon {
  readonly son: Son;
  readonly statut: StatutTraitement;
  readonly dureeMs: number | null;
  readonly versions: number;
}

export interface DepotSons {
  ajouter(son: Son): Promise<void>;
  trouverParId(id: IdSon): Promise<Son | null>;
  /** @throws AdresseDejaPrise si l'artiste a déjà un son à cette adresse. */
  enregistrer(son: Son): Promise<void>;
  /** Supprime le son, ses versions et tout ce qui en dépend (cascade en base). */
  supprimer(id: IdSon): Promise<void>;
  /** Les sons d'un artiste, et seulement les siens (OWASP API1). */
  lister(artisteId: IdCompte, filtres: FiltresSons, page: Page): Promise<PageDe<ResumeSon>>;
}

export interface DepotVersions {
  ajouter(version: Version): Promise<void>;
  trouverParId(id: IdVersion): Promise<Version | null>;
  listerDuSon(sonId: IdSon): Promise<readonly Version[]>;
  enregistrer(version: Version): Promise<void>;
  supprimer(id: IdVersion): Promise<void>;
}

export interface Depots {
  readonly comptes: DepotComptes;
  readonly sessions: DepotSessions;
  readonly liensConnexion: DepotLiensConnexion;
  readonly invites: DepotInvites;
  readonly partages: DepotPartages;
  readonly artistes: DepotArtistes;
  readonly sons: DepotSons;
  readonly versions: DepotVersions;
}

/**
 * Transaction : tout ce que fait `travail` est validé ensemble, ou rien.
 * Les dépôts reçus sont liés à la transaction.
 */
export interface UniteDeTravail {
  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T>;
}
