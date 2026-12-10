import type {
  CommenterSon,
  ListerCommentaires,
  SupprimerCommentaire,
  CreerSondage,
  ListerSondages,
  LireSondage,
  Voter,
  ChangerVote,
  LireResultats,
  CloreSondage,
  ChangerVersionEcoute,
  CreerPartage,
  DemanderNouveauLien,
  EnregistrerSegment,
  LireEcoute,
  ListerDemandesLien,
  ListerPartages,
  OuvrirEcoute,
  OuvrirPartage,
  RevoquerPartage,
  CreerCompte,
  CreerInvite,
  CreerSon,
  CreerVersion,
  DeposerAudio,
  DeposerPochetteSon,
  LireSon,
  LireVersion,
  ListerSons,
  ListerVersions,
  ModifierSon,
  ModifierVersion,
  OrdonnerVersions,
  SupprimerSon,
  SupprimerVersion,
  DemanderLienConnexion,
  FermerSession,
  Identifier,
  LireMonCompte,
  ModifierMonCompte,
  ModifierMonInvite,
  OuvrirSession,
  UtiliserLienConnexion,
} from "@avant-premiere/core";

/** Les cas d'usage que l'adaptateur HTTP expose, construits par la racine de composition. */
export interface CasDUsage {
  readonly creerCompte: CreerCompte;
  readonly lireMonCompte: LireMonCompte;
  readonly modifierMonCompte: ModifierMonCompte;
  readonly ouvrirSession: OuvrirSession;
  readonly fermerSession: FermerSession;
  readonly demanderLienConnexion: DemanderLienConnexion;
  readonly utiliserLienConnexion: UtiliserLienConnexion;
  readonly identifier: Identifier;
  readonly creerInvite: CreerInvite;
  readonly modifierMonInvite: ModifierMonInvite;
  readonly creerSon: CreerSon;
  readonly listerSons: ListerSons;
  readonly lireSon: LireSon;
  readonly modifierSon: ModifierSon;
  readonly supprimerSon: SupprimerSon;
  readonly deposerPochetteSon: DeposerPochetteSon;
  readonly listerVersions: ListerVersions;
  readonly creerVersion: CreerVersion;
  readonly deposerAudio: DeposerAudio;
  readonly lireVersion: LireVersion;
  readonly modifierVersion: ModifierVersion;
  readonly supprimerVersion: SupprimerVersion;
  readonly ordonnerVersions: OrdonnerVersions;
  readonly creerPartage: CreerPartage;
  readonly listerPartages: ListerPartages;
  readonly ouvrirPartage: OuvrirPartage;
  readonly revoquerPartage: RevoquerPartage;
  readonly demanderNouveauLien: DemanderNouveauLien;
  readonly listerDemandesLien: ListerDemandesLien;
  readonly ouvrirEcoute: OuvrirEcoute;
  readonly lireEcoute: LireEcoute;
  readonly changerVersionEcoute: ChangerVersionEcoute;
  readonly enregistrerSegment: EnregistrerSegment;
  readonly commenterSon: CommenterSon;
  readonly listerCommentaires: ListerCommentaires;
  readonly supprimerCommentaire: SupprimerCommentaire;
  readonly creerSondage: CreerSondage;
  readonly listerSondages: ListerSondages;
  readonly lireSondage: LireSondage;
  readonly voter: Voter;
  readonly changerVote: ChangerVote;
  readonly lireResultats: LireResultats;
  readonly cloreSondage: CloreSondage;
}

/** Sondes de disponibilité (/sante/pret). */
export interface Sondes {
  base(): Promise<boolean>;
  stockage(): Promise<boolean>;
  taches(): Promise<boolean>;
}
