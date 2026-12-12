import type { NouveauProfil, ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Commentaire } from "../../domain/commentaires/commentaire.js";
import type { Compte } from "../../domain/comptes/compte.js";
import type { ConfirmationEmail } from "../../domain/comptes/confirmation-email.js";
import type { Ecoute, Segment } from "../../domain/ecoutes/ecoute.js";
import type { Export } from "../../domain/exports/export.js";
import type { Invite } from "../../domain/invites/invite.js";
import type { DemandeLien } from "../../domain/partages/demande-lien.js";
import type { Partage, TypeCible } from "../../domain/partages/partage.js";
import type {
  Preferences,
  PreferencesNotifications,
} from "../../domain/preferences/preferences.js";
import type {
  Decision,
  Projet,
  SonDuProjet,
  TriProjets,
  TypeProjet,
} from "../../domain/projets/projet.js";
import type { LienConnexion } from "../../domain/sessions/lien-connexion.js";
import type { Session } from "../../domain/sessions/session.js";
import type { Sondage, StatutSondage, Vote } from "../../domain/sondages/sondage.js";
import type { Son, TriSons, Visibilite } from "../../domain/sons/son.js";
import type { EcouteObservee } from "../../domain/statistiques/calculs.js";
import type { Email } from "../../domain/valeurs/email.js";
import type {
  IdCommentaire,
  IdCompte,
  IdEcoute,
  IdExport,
  IdInvite,
  IdOption,
  IdPartage,
  IdProjet,
  IdSession,
  IdSon,
  IdSondage,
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
  /** R17 : les comptes dont l'effacement est échu. */
  listerSuppressionsEchues(maintenant: Date): Promise<readonly Compte[]>;
  /** Efface le compte et, en cascade, tout ce qu'il possède en base. */
  supprimer(id: IdCompte): Promise<void>;
}

export interface DepotSessions {
  ajouter(session: Session): Promise<void>;
  trouverParEmpreinte(empreinteJeton: string): Promise<Session | null>;
  prolonger(id: IdSession, expireLe: Date): Promise<void>;
  supprimer(id: IdSession): Promise<void>;
  /** Ferme toutes les sessions du compte sauf celle-ci (changement de mot de passe). */
  supprimerAutres(compteId: IdCompte, sauf: IdSession): Promise<void>;
  /** Efface les sessions expirées avant cette date ; renvoie leur nombre (RGPD). */
  supprimerExpirees(avant: Date): Promise<number>;
}

export interface DepotLiensConnexion {
  ajouter(lien: LienConnexion): Promise<void>;
  trouverParEmpreinte(empreinteJeton: string): Promise<LienConnexion | null>;
  /**
   * Marque le lien utilisé s'il ne l'est pas encore, en une seule écriture
   * conditionnelle. Faux si une autre requête l'a utilisé entre-temps (R18).
   */
  marquerUtilise(empreinteJeton: string, maintenant: Date): Promise<boolean>;
  /** Efface les liens expirés avant cette date, utilisés ou non ; renvoie leur nombre. */
  supprimerExpires(avant: Date): Promise<number>;
}

export interface DepotConfirmationsEmail {
  ajouter(confirmation: ConfirmationEmail): Promise<void>;
  trouverParEmpreinte(empreinteJeton: string): Promise<ConfirmationEmail | null>;
  /** Comme pour un lien de connexion : faux si une autre requête l'a utilisé (R18). */
  marquerUtilisee(empreinteJeton: string, maintenant: Date): Promise<boolean>;
  /** Efface les confirmations expirées avant cette date ; renvoie leur nombre. */
  supprimerExpirees(avant: Date): Promise<number>;
}

export interface DepotInvites {
  ajouter(invite: Invite): Promise<void>;
  trouverParId(id: IdInvite): Promise<Invite | null>;
  trouverParEmpreinte(empreinteJeton: string): Promise<Invite | null>;
  enregistrer(invite: Invite): Promise<void>;
  /** Les invités créés par ce partage depuis cette date (limite d'API6). */
  compterDepuis(partageId: IdPartage, depuis: Date): Promise<number>;
}

export interface FiltresPartages {
  readonly cibleType?: TypeCible;
  readonly cibleId?: string;
  /** Vrai : seulement les liens qui donnent encore accès ; faux : seulement les autres. */
  readonly actif?: boolean;
  /** Vrai : garde aussi les liens supprimés par l'artiste (export RGPD, ligne 17). */
  readonly avecMasques?: boolean;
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
  /** Suppression logique (ligne 87) : faux si le lien était déjà masqué. */
  masquer(id: IdPartage, masqueLe: Date): Promise<boolean>;
  /** Écriture conditionnelle : faux si le partage était déjà révoqué (ligne 58). */
  revoquer(id: IdPartage, revoqueLe: Date, motif: string | null): Promise<boolean>;
  /** R17 : coupe d'un coup les liens encore ouverts de l'artiste, avec ce motif. */
  revoquerTousDe(artisteId: IdCompte, revoqueLe: Date, motif: string): Promise<void>;
  /** Rouvre les liens coupés à cet instant avec ce motif (annulation de R17). */
  retablirRevoques(artisteId: IdCompte, revoqueLe: Date, motif: string): Promise<void>;
  /**
   * Compte une écoute si le plafond le permet, en une seule écriture
   * conditionnelle : deux proches ne dépassent jamais ensemble `ecoutesMax`.
   */
  consommerEcoute(id: IdPartage): Promise<boolean>;
  /**
   * Les partages par lesquels ce compte a ouvert au moins une écoute : c'est
   * ainsi qu'un auditeur connecté retrouve son accès à un son ou à un sondage.
   */
  ecoutesParCompte(compteId: IdCompte): Promise<readonly Partage[]>;
}

export interface DepotDemandesLien {
  ajouter(demande: DemandeLien): Promise<void>;
  /** Les plus récentes d'abord. */
  listerDuPartage(partageId: IdPartage, page: Page): Promise<PageDe<DemandeLien>>;
}

/** Une ligne de la bibliothèque (ligne 16) : un son écouté, et où le reprendre. */
export interface ElementBibliotheque {
  readonly sonId: IdSon;
  readonly titre: string;
  readonly artiste: { readonly slug: Slug; readonly nomScene: string };
  /** La dernière écoute : sa version et sa position. */
  readonly reprise: { readonly versionId: IdVersion; readonly positionMs: number };
  /** La première écoute de ce son. */
  readonly ajouteLe: Date;
}

export type TriBibliotheque = "-ajouteLe" | "ajouteLe";

export interface DepotEcoutes {
  ajouter(ecoute: Ecoute): Promise<void>;
  trouverParId(id: IdEcoute): Promise<Ecoute | null>;
  enregistrer(ecoute: Ecoute): Promise<void>;
  /**
   * Les sons écoutés par ce compte, en personne ou par un invité qu'il s'est
   * rattaché ; un son par ligne.
   */
  bibliotheque(
    compteId: IdCompte,
    tri: TriBibliotheque,
    page: Page,
  ): Promise<PageDe<ElementBibliotheque>>;
  /** Les écoutes de cette personne par ce lien, des plus anciennes aux plus récentes (écran 16). */
  duVotant(partageId: IdPartage, votant: Votant): Promise<readonly Ecoute[]>;
}

/** Résultat d'un envoi de segment : nouveau, ou déjà reçu (avec ce qui l'avait été). */
export type ResultatSegment =
  { readonly cree: true } | { readonly cree: false; readonly existant: Segment };

export interface DepotSegments {
  /** Insère le segment s'il est nouveau, sans « vérifier puis insérer » (R13). */
  ajouterSiNouveau(segment: Segment): Promise<ResultatSegment>;
}

/** Qui a donné un avis : un compte ou un invité, jamais les deux. */
export interface Votant {
  readonly compteId: IdCompte | null;
  readonly inviteId: IdInvite | null;
}

/**
 * Les commentaires qu'une personne peut lire : tous pour l'artiste ; pour un
 * proche, ceux de son partage et ceux de l'artiste ; sur un son public sans
 * partage, ceux laissés hors partage.
 */
export type PorteeCommentaires =
  | { readonly type: "tout" }
  | { readonly type: "partage"; readonly partageId: IdPartage; readonly artisteId: IdCompte }
  | { readonly type: "public" };

export interface FiltresCommentaires {
  readonly versionId?: IdVersion;
  readonly depuisMs?: number;
  readonly jusquAMs?: number;
  /** Curseur : les commentaires strictement après ce point (position, puis identifiant). */
  readonly apres?: { readonly positionMs: number; readonly id: IdCommentaire };
}

export interface DepotCommentaires {
  ajouter(commentaire: Commentaire): Promise<void>;
  trouverParId(id: IdCommentaire): Promise<Commentaire | null>;
  supprimer(id: IdCommentaire): Promise<void>;
  /** Triés par position puis par identifiant ; `limit` éléments au plus. */
  lister(
    sonId: IdSon,
    portee: PorteeCommentaires,
    filtres: FiltresCommentaires,
    limit: number,
  ): Promise<readonly Commentaire[]>;
  /** R4 : a-t-il déjà commenté ce son ? */
  aCommente(sonId: IdSon, votant: Votant): Promise<boolean>;
  /** Combien de commentaires cette personne a laissés sur chacun de ces sons (écran 16). */
  compterDuVotant(sonIds: readonly IdSon[], votant: Votant): Promise<ReadonlyMap<IdSon, number>>;
  /** Combien de commentaires chacun de ces sons a reçus, tous partages confondus (écran 6). */
  compterParSon(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>>;
}

/** Une ligne de l'écran 14 : le sondage et son nombre de votants. */
export interface ResumeSondage {
  readonly sondage: Sondage;
  readonly votants: number;
}

export interface DepotSondages {
  ajouter(sondage: Sondage): Promise<void>;
  trouverParId(id: IdSondage): Promise<Sondage | null>;
  /** Les sondages d'un artiste, les plus récents d'abord ; `maintenant` décide de « clos ». */
  lister(
    artisteId: IdCompte,
    statut: StatutSondage | undefined,
    maintenant: Date,
    page: Page,
  ): Promise<PageDe<ResumeSondage>>;
  /** Écriture conditionnelle : faux s'il était déjà clos à la main (ligne 74). */
  clore(id: IdSondage, closLe: Date): Promise<boolean>;
}

export interface DepotVotes {
  /** @throws DejaVote si ce votant a déjà voté (R1, unicité en base). */
  ajouter(vote: Vote): Promise<void>;
  trouver(sondageId: IdSondage, votant: Votant): Promise<Vote | null>;
  /** Remplace l'option du vote existant (ligne 72). */
  changer(vote: Vote): Promise<void>;
  /** Le nombre de votes par option ; une option sans vote est absente. */
  compter(sondageId: IdSondage): Promise<ReadonlyMap<IdOption, number>>;
}

export interface DepotArtistes {
  /**
   * Crée le profil avec la première adresse libre parmi `adresses` (la dernière
   * est toujours libre), sans « vérifier puis insérer ».
   */
  ajouterAvecAdresseLibre(profil: NouveauProfil, adresses: readonly Slug[]): Promise<ProfilArtiste>;
  trouverParCompte(compteId: IdCompte): Promise<ProfilArtiste | null>;
  trouverParSlug(slug: Slug): Promise<ProfilArtiste | null>;
  /** @throws AdresseDejaPrise si la nouvelle adresse appartient à un autre artiste (R19). */
  enregistrer(profil: ProfilArtiste): Promise<void>;
}

/**
 * Préférences d'un compte (lignes 11 à 14). Un compte qui n'a rien réglé n'a
 * pas de ligne : le cas d'usage rend alors les valeurs par défaut.
 */
export interface DepotPreferences {
  lire(compteId: IdCompte): Promise<Preferences | null>;
  enregistrer(compteId: IdCompte, preferences: Preferences): Promise<void>;
  lireNotifications(compteId: IdCompte): Promise<PreferencesNotifications | null>;
  enregistrerNotifications(
    compteId: IdCompte,
    preferences: PreferencesNotifications,
  ): Promise<void>;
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

/** Un son visible sur la page publique (ligne 24) : sa version principale est prête. */
export interface SonPublie {
  readonly son: Son;
  readonly dureeMs: number;
  /** La date de publication, ou la création pour un son public sans date. */
  readonly publieLe: Date;
}

export type TriSonsPublics = "-publieLe" | "publieLe";

export interface DepotSons {
  ajouter(son: Son): Promise<void>;
  trouverParId(id: IdSon): Promise<Son | null>;
  /** @throws AdresseDejaPrise si l'artiste a déjà un son à cette adresse. */
  enregistrer(son: Son): Promise<void>;
  /** Supprime le son, ses versions et tout ce qui en dépend (cascade en base). */
  supprimer(id: IdSon): Promise<void>;
  /** Les sons d'un artiste, et seulement les siens (OWASP API1). */
  lister(artisteId: IdCompte, filtres: FiltresSons, page: Page): Promise<PageDe<ResumeSon>>;
  /** Parmi ces identifiants, les sons de cet artiste ; les autres sont ignorés. */
  listerParIds(artisteId: IdCompte, ids: readonly IdSon[]): Promise<readonly Son[]>;
  /** Tous les identifiants des sons de l'artiste (mesure du stockage, export). */
  listerIds(artisteId: IdCompte): Promise<readonly IdSon[]>;
  /** Ligne 24 : publics, ou programmés et déjà publiés à `maintenant`, prêts à l'écoute. */
  listerPublies(
    artisteId: IdCompte,
    maintenant: Date,
    tri: TriSonsPublics,
    page: Page,
  ): Promise<PageDe<SonPublie>>;
}

export interface DepotVersions {
  ajouter(version: Version): Promise<void>;
  trouverParId(id: IdVersion): Promise<Version | null>;
  listerDuSon(sonId: IdSon): Promise<readonly Version[]>;
  enregistrer(version: Version): Promise<void>;
  supprimer(id: IdVersion): Promise<void>;
}

export interface FiltresProjets {
  readonly type?: TypeProjet;
  readonly tri: TriProjets;
}

/** Un projet qui contient un son, et le sort de ce son dans le projet. */
export interface ProjetDuSon {
  readonly projet: Projet;
  readonly decision: Decision;
}

/** Une ligne de la liste des projets : le projet et son nombre de sons. */
export interface ResumeProjet {
  readonly projet: Projet;
  readonly sons: number;
}

export interface DepotProjets {
  ajouter(projet: Projet): Promise<void>;
  trouverParId(id: IdProjet): Promise<Projet | null>;
  enregistrer(projet: Projet): Promise<void>;
  /** Supprime le projet et sa liste ; les sons restent dans la bibliothèque (ligne 47). */
  supprimer(id: IdProjet): Promise<void>;
  lister(artisteId: IdCompte, filtres: FiltresProjets, page: Page): Promise<PageDe<ResumeProjet>>;
  /** Tous les identifiants des projets de l'artiste (mesure du stockage, export). */
  listerIds(artisteId: IdCompte): Promise<readonly IdProjet[]>;
  /**
   * Ligne 25 : les projets non privés, par date de sortie croissante (sans
   * date à la fin) ; avec `depuis` (AAAA-MM-JJ), seulement les sorties à venir.
   */
  listerPublics(artisteId: IdCompte, depuis: string | null, page: Page): Promise<PageDe<Projet>>;
  /** Les sons du projet, dans l'ordre de leur position. */
  listerSons(projetId: IdProjet): Promise<readonly SonDuProjet[]>;
  /** Remplace toute la liste (ligne 50). */
  remplacerSons(projetId: IdProjet, sons: readonly SonDuProjet[]): Promise<void>;
  /** Les projets qui contiennent ce son, et sa décision dans chacun, récents d'abord (ligne 35). */
  projetsDuSon(sonId: IdSon): Promise<readonly ProjetDuSon[]>;
}

/** Une période de statistiques (`?depuis`, `?jusqu_a`) ; une borne absente n'en limite pas. */
export interface Periode {
  readonly depuis: Date | null;
  readonly jusqua: Date | null;
}

/** Lecture seule : les données brutes dont les statistiques sont tirées. */
export interface DepotStatistiques {
  /** Les écoutes de ces sons ouvertes dans la période, passages dans l'ordre de réception. */
  ecoutes(sonIds: readonly IdSon[], periode: Periode): Promise<readonly EcouteObservee[]>;
  /** Les votes des options qui désignent une version ou un extrait de chacun de ces sons. */
  votesParSon(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>>;
  /** Les votes des options qui désignent chaque version de ce son. */
  votesParVersion(sonId: IdSon): Promise<ReadonlyMap<IdVersion, number>>;
}

export interface DepotExports {
  ajouter(exportation: Export): Promise<void>;
  trouverParId(id: IdExport): Promise<Export | null>;
  enregistrer(exportation: Export): Promise<void>;
  /** L'export de ce compte encore en préparation, s'il y en a un (409, ligne 17). */
  enPreparation(compteId: IdCompte): Promise<Export | null>;
  /** Les exports prêts dont l'archive a dépassé ses 7 jours. */
  listerExpires(maintenant: Date): Promise<readonly Export[]>;
  supprimer(id: IdExport): Promise<void>;
  /** Les exports d'un compte, pour vider leurs archives quand il est effacé. */
  listerIdsDuCompte(compteId: IdCompte): Promise<readonly IdExport[]>;
}

export interface Depots {
  readonly comptes: DepotComptes;
  readonly sessions: DepotSessions;
  readonly liensConnexion: DepotLiensConnexion;
  readonly confirmationsEmail: DepotConfirmationsEmail;
  readonly invites: DepotInvites;
  readonly partages: DepotPartages;
  readonly demandesLien: DepotDemandesLien;
  readonly ecoutes: DepotEcoutes;
  readonly segments: DepotSegments;
  readonly artistes: DepotArtistes;
  readonly sons: DepotSons;
  readonly versions: DepotVersions;
  readonly commentaires: DepotCommentaires;
  readonly sondages: DepotSondages;
  readonly votes: DepotVotes;
  readonly projets: DepotProjets;
  readonly statistiques: DepotStatistiques;
  readonly preferences: DepotPreferences;
  readonly exports: DepotExports;
}

/**
 * Transaction : tout ce que fait `travail` est validé ensemble, ou rien.
 * Les dépôts reçus sont liés à la transaction.
 */
export interface UniteDeTravail {
  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T>;
}
