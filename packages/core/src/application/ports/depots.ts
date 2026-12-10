import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Compte } from "../../domain/comptes/compte.js";
import type { Ecoute, Segment } from "../../domain/ecoutes/ecoute.js";
import type { Invite } from "../../domain/invites/invite.js";
import type { DemandeLien } from "../../domain/partages/demande-lien.js";
import type { Partage, TypeCible } from "../../domain/partages/partage.js";
import type { LienConnexion } from "../../domain/sessions/lien-connexion.js";
import type { Session } from "../../domain/sessions/session.js";
import type { Son, TriSons, Visibilite } from "../../domain/sons/son.js";
import type { Email } from "../../domain/valeurs/email.js";
import type {
  IdCompte,
  IdEcoute,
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

export interface FiltresPartages {
  readonly cibleType?: TypeCible;
  readonly cibleId?: string;
  /** Vrai : seulement les liens qui donnent encore accès ; faux : seulement les autres. */
  readonly actif?: boolean;
}

export interface DepotPartages {
  ajouter(partage: Partage): Promise<void>;
  trouverParEmpreinte(empreinteJeton: string): Promise<Partage | null>;
  trouverParId(id: IdPartage): Promise<Partage | null>;
  /** Les partages d'un artiste, les plus récents d'abord ; `maintenant` décide de « actif ». */
  lister(
    artisteId: IdCompte,
    filtres: FiltresPartages,
    maintenant: Date,
    page: Page,
  ): Promise<PageDe<Partage>>;
  /** Écriture conditionnelle : faux si le partage était déjà révoqué (ligne 58). */
  revoquer(id: IdPartage, revoqueLe: Date, motif: string | null): Promise<boolean>;
  /**
   * Compte une écoute si le plafond le permet, en une seule écriture
   * conditionnelle : deux proches ne dépassent jamais ensemble `ecoutesMax`.
   */
  consommerEcoute(id: IdPartage): Promise<boolean>;
}

export interface DepotDemandesLien {
  ajouter(demande: DemandeLien): Promise<void>;
  /** Les plus récentes d'abord. */
  listerDuPartage(partageId: IdPartage, page: Page): Promise<PageDe<DemandeLien>>;
}

export interface DepotEcoutes {
  ajouter(ecoute: Ecoute): Promise<void>;
  trouverParId(id: IdEcoute): Promise<Ecoute | null>;
  enregistrer(ecoute: Ecoute): Promise<void>;
}

/** Résultat d'un envoi de segment : nouveau, ou déjà reçu (avec ce qui l'avait été). */
export type ResultatSegment =
  { readonly cree: true } | { readonly cree: false; readonly existant: Segment };

export interface DepotSegments {
  /** Insère le segment s'il est nouveau, sans « vérifier puis insérer » (R13). */
  ajouterSiNouveau(segment: Segment): Promise<ResultatSegment>;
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
  readonly demandesLien: DepotDemandesLien;
  readonly ecoutes: DepotEcoutes;
  readonly segments: DepotSegments;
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
