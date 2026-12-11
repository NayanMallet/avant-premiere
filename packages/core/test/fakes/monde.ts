import {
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
  ChangerVote,
  CloreSondage,
  CommenterSon,
  CreerSondage,
  LireResultats,
  LireSondage,
  ListerCommentaires,
  ListerSondages,
  SupprimerCommentaire,
  Voter,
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
  adressesCandidates,
  CreerCompte,
  CreerInvite,
  CreerSon,
  CreerVersion,
  DeposerAudio,
  DeposerPochetteSon,
  GenererFormeOnde,
  LireSon,
  LireVersion,
  ListerSons,
  ListerVersions,
  ModifierSon,
  ModifierVersion,
  OrdonnerVersions,
  SupprimerSon,
  SupprimerVersion,
  TraiterAudio,
  DemanderLienConnexion,
  FermerSession,
  Identifier,
  AnnulerSuppressionCompte,
  ChangerEmail,
  ChangerMotDePasse,
  DemanderSuppressionCompte,
  EffacerComptesEchus,
  LireBibliotheque,
  LireArtiste,
  ListerProjetsArtiste,
  ListerSonsArtiste,
  ModifierMonProfil,
  RemplacerImageProfil,
  DemanderExport,
  LireExport,
  PreparerExport,
  EffacerExportsExpires,
  EffacerJetonsPerimes,
  LireStockage,
  ConfirmerEmail,
  LireMonCompte,
  LirePreferences,
  LirePreferencesNotifications,
  ModifierMonCompte,
  RemplacerPreferences,
  RemplacerPreferencesNotifications,
  ModifierMonInvite,
  OuvrirSession,
  UtiliserLienConnexion,
} from "../../src/index.js";

import { DepotsEnMemoire } from "./depots-en-memoire.js";
import {
  ADRESSES_WEB_TEST,
  ArchiveurEnMemoire,
  ChiffreurFactice,
  AnalyseurFactice,
  FileEnMemoire,
  HacheurFactice,
  HorlogeFixe,
  IdsSequentiels,
  JetonsPrevisibles,
  MessagerieEnMemoire,
  ReceptionEnMemoire,
  StockageEnMemoire,
  TraitementFactice,
} from "./services.js";

import type {
  Invite,
  Partage,
  Compte,
  CompteConnecte,
  Email,
  Identite,
  Prenom,
  Son,
  Version,
} from "../../src/index.js";

export const MOT_DE_PASSE_TEST = "une phrase de passe solide";
export const JETON_PARTAGE_TEST = "Xk9fQ2vR7tLm4NaB8cWz3Q";

/**
 * Un « monde » de test : faux adaptateurs et cas d'usage câblés comme dans la
 * racine de composition de l'API, plus des constructeurs de données.
 */
export class Monde {
  readonly depots = new DepotsEnMemoire();
  readonly horloge = new HorlogeFixe();
  readonly ids = new IdsSequentiels();
  readonly jetons = new JetonsPrevisibles();
  readonly chiffreur = new ChiffreurFactice();
  readonly hacheur = new HacheurFactice();
  readonly messagerie = new MessagerieEnMemoire();
  readonly adresses = ADRESSES_WEB_TEST;
  readonly stockage = new StockageEnMemoire(this.horloge);
  readonly reception = new ReceptionEnMemoire();
  readonly analyseur = new AnalyseurFactice();
  readonly traitement = new TraitementFactice();
  readonly taches = new FileEnMemoire();
  readonly archiveur = new ArchiveurEnMemoire();

  private readonly dependances = {
    comptes: this.depots.comptes,
    sessions: this.depots.sessions,
    liensConnexion: this.depots.liensConnexion,
    confirmationsEmail: this.depots.confirmationsEmail,
    invites: this.depots.invites,
    partages: this.depots.partages,
    demandesLien: this.depots.demandesLien,
    ecoutes: this.depots.ecoutes,
    segments: this.depots.segments,
    chiffreur: this.chiffreur,
    artistes: this.depots.artistes,
    sons: this.depots.sons,
    versions: this.depots.versions,
    commentaires: this.depots.commentaires,
    sondages: this.depots.sondages,
    votes: this.depots.votes,
    projets: this.depots.projets,
    statistiques: this.depots.statistiques,
    preferences: this.depots.preferences,
    exports: this.depots.exports,
    archiveur: this.archiveur,
    stockage: this.stockage,
    reception: this.reception,
    analyseur: this.analyseur,
    traitement: this.traitement,
    taches: this.taches,
    uniteDeTravail: this.depots,
    horloge: this.horloge,
    ids: this.ids,
    jetons: this.jetons,
    hacheur: this.hacheur,
    messagerie: this.messagerie,
    adresses: this.adresses,
  };

  readonly casDUsage = {
    creerCompte: new CreerCompte(this.dependances),
    lireMonCompte: new LireMonCompte(this.dependances),
    modifierMonCompte: new ModifierMonCompte(this.dependances),
    changerMotDePasse: new ChangerMotDePasse(this.dependances),
    changerEmail: new ChangerEmail(this.dependances),
    confirmerEmail: new ConfirmerEmail(this.dependances),
    lireStockage: new LireStockage(this.dependances),
    demanderSuppressionCompte: new DemanderSuppressionCompte(this.dependances),
    annulerSuppressionCompte: new AnnulerSuppressionCompte(this.dependances),
    effacerComptesEchus: new EffacerComptesEchus(this.dependances),
    lireBibliotheque: new LireBibliotheque(this.dependances),
    lireArtiste: new LireArtiste(this.dependances),
    listerSonsArtiste: new ListerSonsArtiste(this.dependances),
    listerProjetsArtiste: new ListerProjetsArtiste(this.dependances),
    modifierMonProfil: new ModifierMonProfil(this.dependances),
    remplacerImageProfil: new RemplacerImageProfil(this.dependances),
    demanderExport: new DemanderExport(this.dependances),
    lireExport: new LireExport(this.dependances),
    preparerExport: new PreparerExport(this.dependances),
    effacerExportsExpires: new EffacerExportsExpires(this.dependances),
    effacerJetonsPerimes: new EffacerJetonsPerimes(this.dependances),
    lirePreferences: new LirePreferences(this.dependances),
    remplacerPreferences: new RemplacerPreferences(this.dependances),
    lirePreferencesNotifications: new LirePreferencesNotifications(this.dependances),
    remplacerPreferencesNotifications: new RemplacerPreferencesNotifications(this.dependances),
    ouvrirSession: new OuvrirSession(this.dependances),
    fermerSession: new FermerSession(this.dependances),
    demanderLienConnexion: new DemanderLienConnexion(this.dependances),
    utiliserLienConnexion: new UtiliserLienConnexion(this.dependances),
    identifier: new Identifier(this.dependances),
    creerInvite: new CreerInvite(this.dependances),
    modifierMonInvite: new ModifierMonInvite(this.dependances),
    creerSon: new CreerSon(this.dependances),
    listerSons: new ListerSons(this.dependances),
    lireSon: new LireSon(this.dependances),
    modifierSon: new ModifierSon(this.dependances),
    supprimerSon: new SupprimerSon(this.dependances),
    deposerPochetteSon: new DeposerPochetteSon(this.dependances),
    listerVersions: new ListerVersions(this.dependances),
    creerVersion: new CreerVersion(this.dependances),
    deposerAudio: new DeposerAudio(this.dependances),
    lireVersion: new LireVersion(this.dependances),
    modifierVersion: new ModifierVersion(this.dependances),
    supprimerVersion: new SupprimerVersion(this.dependances),
    ordonnerVersions: new OrdonnerVersions(this.dependances),
    creerPartage: new CreerPartage(this.dependances),
    listerPartages: new ListerPartages(this.dependances),
    ouvrirPartage: new OuvrirPartage(this.dependances),
    lireSuiviDuPartage: new LireSuiviDuPartage(this.dependances),
    revoquerPartage: new RevoquerPartage(this.dependances),
    supprimerPartage: new SupprimerPartage(this.dependances),
    demanderNouveauLien: new DemanderNouveauLien(this.dependances),
    listerDemandesLien: new ListerDemandesLien(this.dependances),
    ouvrirEcoute: new OuvrirEcoute(this.dependances),
    lireEcoute: new LireEcoute(this.dependances),
    changerVersionEcoute: new ChangerVersionEcoute(this.dependances),
    enregistrerSegment: new EnregistrerSegment(this.dependances),
    commenterSon: new CommenterSon(this.dependances),
    listerCommentaires: new ListerCommentaires(this.dependances),
    supprimerCommentaire: new SupprimerCommentaire(this.dependances),
    creerSondage: new CreerSondage(this.dependances),
    listerSondages: new ListerSondages(this.dependances),
    lireSondage: new LireSondage(this.dependances),
    voter: new Voter(this.dependances),
    changerVote: new ChangerVote(this.dependances),
    lireResultats: new LireResultats(this.dependances),
    cloreSondage: new CloreSondage(this.dependances),
    creerProjet: new CreerProjet(this.dependances),
    listerProjets: new ListerProjets(this.dependances),
    lireProjet: new LireProjet(this.dependances),
    modifierProjet: new ModifierProjet(this.dependances),
    supprimerProjet: new SupprimerProjet(this.dependances),
    deposerPochetteProjet: new DeposerPochetteProjet(this.dependances),
    listerSonsDuProjet: new ListerSonsDuProjet(this.dependances),
    remplacerSonsDuProjet: new RemplacerSonsDuProjet(this.dependances),
    validerTracklist: new ValiderTracklist(this.dependances),
    deverrouillerTracklist: new DeverrouillerTracklist(this.dependances),
    listerProjetsDuSon: new ListerProjetsDuSon(this.dependances),
    lireStatistiquesSon: new LireStatistiquesSon(this.dependances),
    comparerVersions: new ComparerVersions(this.dependances),
    lireClassement: new LireClassement(this.dependances),
    lireStatistiquesProjet: new LireStatistiquesProjet(this.dependances),
  };

  /** Les tâches du worker, câblées comme dans sa racine de composition. */
  readonly worker = {
    traiterAudio: new TraiterAudio(this.dependances),
    genererFormeOnde: new GenererFormeOnde(this.dependances),
  };

  /** Un compte inscrit (artiste par défaut, avec MOT_DE_PASSE_TEST). */
  async compte(surcharges: Partial<Compte> = {}): Promise<Compte> {
    const compte: Compte = {
      id: this.ids.generer("compte"),
      email: "nayan@example.com" as Email,
      prenom: "Nayan" as Prenom,
      role: "artiste",
      langue: "fr",
      motDePasseHache: `hache(${MOT_DE_PASSE_TEST})`,
      creeLe: this.horloge.maintenant(),
      suppressionPrevueLe: null,
      ...surcharges,
    };
    await this.depots.comptes.ajouter(compte);
    return compte;
  }

  /** Un artiste inscrit, avec son profil public (créé avec le compte). */
  async artiste(surcharges: Partial<Compte> = {}): Promise<Compte> {
    const compte = await this.compte({ role: "artiste", ...surcharges });
    await this.depots.artistes.ajouterAvecAdresseLibre(
      { compteId: compte.id, nomScene: compte.prenom, creeLe: compte.creeLe },
      adressesCandidates(compte.id, compte.prenom),
    );
    return compte;
  }

  /** L'identité d'une personne connectée avec ce compte. */
  connecte(compte: Compte): Identite {
    const connecte: CompteConnecte = {
      id: compte.id,
      role: compte.role,
      sessionId: "se_00000000000000000000000000",
      sessionExpireLe: this.horloge.maintenant(),
      sessionProlongee: false,
    };
    return { compte: connecte, invite: null };
  }

  /** Un son de l'artiste, dont la version principale est prête (192 s). */
  async son(
    artiste: Compte,
    surcharges: Partial<Son> = {},
    principale: Partial<Version> = {},
  ): Promise<{ son: Son; principale: Version }> {
    const { son } = await this.casDUsage.creerSon.executer(
      { titre: "Minuit sur la Garonne", visibilite: "privee" },
      this.connecte(artiste),
    );
    const modifie = { ...son, ...surcharges };
    await this.depots.sons.enregistrer(modifie);
    const version = await this.version(modifie, {
      id: son.versionPrincipaleId,
      position: 0,
      ...principale,
    });
    return { son: modifie, principale: version };
  }

  /** Une version prête d'un son (remplace la version de même identifiant). */
  version(son: Son, surcharges: Partial<Version> = {}): Promise<Version> {
    const id = surcharges.id ?? this.ids.generer("version");
    const version: Version = {
      id,
      sonId: son.id,
      libelle: "Mix 1",
      position: this.depots.versions.lignes.size,
      statut: "pret",
      dureeMs: 192_000,
      cleOriginal: `sons/${son.id}/versions/${id}/original`,
      cleEcoute: `sons/${son.id}/versions/${id}/ecoute.m4a`,
      cleFormeOnde: null,
      messageEchec: null,
      ecouteeLe: null,
      ajouteeLe: this.horloge.maintenant(),
      ...surcharges,
    };
    this.depots.versions.lignes.set(id, version);
    return Promise.resolve(version);
  }

  /** Un invité arrivé par ce partage, avec l'identité qui le représente. */
  async invite(
    partageId: Partage["id"],
    surcharges: Partial<Invite> = {},
  ): Promise<{ invite: Invite; identite: Identite }> {
    const invite: Invite = {
      id: this.ids.generer("invite"),
      empreinteJeton: `invite-${String(this.depots.invites.lignes.size)}`,
      partageId,
      prenom: "Léa" as Prenom,
      anonyme: false,
      compteId: null,
      creeLe: this.horloge.maintenant(),
      ...surcharges,
    };
    await this.depots.invites.ajouter(invite);
    return { invite, identite: { compte: null, invite: { id: invite.id } } };
  }

  /** Un partage ; renvoie son jeton en clair, comme le présenterait le lien. */
  partage(surcharges: Partial<Partage> = {}, jeton = JETON_PARTAGE_TEST): string {
    const partage: Partage = {
      id: this.ids.generer("partage"),
      artisteId: "u_00000000000000000000000000",
      nomSceneArtiste: "Nayan",
      cible: { type: "son", id: "so_00000000000000000000000000" },
      empreinteJeton: this.jetons.empreinte(jeton),
      jetonChiffre: this.chiffreur.chiffrer(jeton),
      sondageId: null,
      expireLe: null,
      revoqueLe: null,
      motifRevocation: null,
      masqueLe: null,
      ecoutesMax: null,
      ecoutesUtilisees: 0,
      commentairesAutorises: true,
      anonymatAutorise: true,
      aveugle: true,
      creeLe: this.horloge.maintenant(),
      ...surcharges,
    };
    this.depots.partages.lignes.set(partage.empreinteJeton, partage);
    return jeton;
  }
}
