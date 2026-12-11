import type {
  ComparerVersions,
  CreerProjet,
  DeposerPochetteProjet,
  DeverrouillerTracklist,
  LireClassement,
  LireProjet,
  LireStatistiquesProjet,
  LireStatistiquesSon,
  ListerProjets,
  ListerProjetsDuSon,
  ListerSonsDuProjet,
  ModifierProjet,
  RemplacerSonsDuProjet,
  SupprimerProjet,
  ValiderTracklist,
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
  LireSuiviDuPartage,
  RevoquerPartage,
  SupprimerPartage,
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
  AnnulerSuppressionCompte,
  ChangerEmail,
  ChangerMotDePasse,
  DemanderExport,
  DemanderSuppressionCompte,
  ConfirmerEmail,
  LireArtiste,
  LireBibliotheque,
  LireExport,
  ListerProjetsArtiste,
  ListerSonsArtiste,
  ModifierMonProfil,
  RemplacerImageProfil,
  LireMonCompte,
  LirePreferences,
  LireStockage,
  LirePreferencesNotifications,
  ModifierMonCompte,
  ModifierMonInvite,
  RemplacerPreferences,
  RemplacerPreferencesNotifications,
  OuvrirSession,
  UtiliserLienConnexion,
} from "@avant-premiere/core";

/** Les cas d'usage que l'adaptateur HTTP expose, construits par la racine de composition. */
export interface CasDUsage {
  readonly creerCompte: CreerCompte;
  readonly lireMonCompte: LireMonCompte;
  readonly modifierMonCompte: ModifierMonCompte;
  readonly changerMotDePasse: ChangerMotDePasse;
  readonly changerEmail: ChangerEmail;
  readonly confirmerEmail: ConfirmerEmail;
  readonly lirePreferences: LirePreferences;
  readonly lireStockage: LireStockage;
  readonly lireBibliotheque: LireBibliotheque;
  readonly demanderSuppressionCompte: DemanderSuppressionCompte;
  readonly demanderExport: DemanderExport;
  readonly lireExport: LireExport;
  readonly lireArtiste: LireArtiste;
  readonly listerSonsArtiste: ListerSonsArtiste;
  readonly listerProjetsArtiste: ListerProjetsArtiste;
  readonly modifierMonProfil: ModifierMonProfil;
  readonly remplacerImageProfil: RemplacerImageProfil;
  readonly annulerSuppressionCompte: AnnulerSuppressionCompte;
  readonly remplacerPreferences: RemplacerPreferences;
  readonly lirePreferencesNotifications: LirePreferencesNotifications;
  readonly remplacerPreferencesNotifications: RemplacerPreferencesNotifications;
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
  readonly lireSuiviDuPartage: LireSuiviDuPartage;
  readonly revoquerPartage: RevoquerPartage;
  readonly supprimerPartage: SupprimerPartage;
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
  readonly creerProjet: CreerProjet;
  readonly listerProjets: ListerProjets;
  readonly lireProjet: LireProjet;
  readonly modifierProjet: ModifierProjet;
  readonly supprimerProjet: SupprimerProjet;
  readonly deposerPochetteProjet: DeposerPochetteProjet;
  readonly listerSonsDuProjet: ListerSonsDuProjet;
  readonly remplacerSonsDuProjet: RemplacerSonsDuProjet;
  readonly validerTracklist: ValiderTracklist;
  readonly deverrouillerTracklist: DeverrouillerTracklist;
  readonly listerProjetsDuSon: ListerProjetsDuSon;
  readonly lireStatistiquesSon: LireStatistiquesSon;
  readonly comparerVersions: ComparerVersions;
  readonly lireClassement: LireClassement;
  readonly lireStatistiquesProjet: LireStatistiquesProjet;
}

/** Sondes de disponibilité (/sante/pret). */
export interface Sondes {
  base(): Promise<boolean>;
  stockage(): Promise<boolean>;
  taches(): Promise<boolean>;
}
