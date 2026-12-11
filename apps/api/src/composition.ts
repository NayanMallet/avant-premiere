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
  ChangerVersionEcoute,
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
  DemanderLienConnexion,
  DeposerAudio,
  DeposerPochetteSon,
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
  RemplacerPreferences,
  RemplacerPreferencesNotifications,
  LireSon,
  LireVersion,
  ListerSons,
  ListerVersions,
  ModifierMonCompte,
  ModifierMonInvite,
  ModifierSon,
  ModifierVersion,
  OrdonnerVersions,
  OuvrirSession,
  SupprimerSon,
  SupprimerVersion,
  UtiliserLienConnexion,
} from "@avant-premiere/core";
import {
  AnalyseurFfprobe,
  ChiffreurAesGcm,
  adressesWeb,
  connecterBase,
  depotsDrizzle,
  fileDeTachesPgBoss,
  HacheurArgon2,
  HorlogeSysteme,
  IdentifiantsTypeId,
  JetonsCrypto,
  MessagerieSmtp,
  ReceptionSurDisque,
  StockageS3,
  UniteDeTravailDrizzle,
} from "@avant-premiere/infra";

import type { CasDUsage, Sondes } from "./cas-d-usage.js";
import type { Config } from "./config.js";
import type { Depots } from "@avant-premiere/core";
import type { ConnexionBase, FilePgBoss } from "@avant-premiere/infra";

export interface Composition {
  readonly casDUsage: CasDUsage;
  readonly sondes: Sondes;
  readonly connexion: ConnexionBase;
  /** La file pg-boss : démarrée avant d'écouter, arrêtée avec l'API. */
  readonly file: FilePgBoss;
}

/**
 * Racine de composition de l'API : le seul endroit qui connaît à la fois les
 * cas d'usage et les adaptateurs. Injection par constructeur, sans conteneur.
 */
export function composer(config: Config): Composition {
  const connexion = connecterBase({ url: config.urlBase });
  const horloge = new HorlogeSysteme();
  const stockage = new StockageS3(config.stockage, horloge);
  const file = fileDeTachesPgBoss(config.urlBase);
  const dependances = {
    ...depotsDrizzle(connexion.base),
    uniteDeTravail: new UniteDeTravailDrizzle(connexion.base),
    horloge,
    ids: new IdentifiantsTypeId(),
    jetons: new JetonsCrypto(),
    chiffreur: new ChiffreurAesGcm(config.cleChiffrementJetons),
    hacheur: new HacheurArgon2(),
    messagerie: new MessagerieSmtp(config.smtp),
    adresses: adressesWeb(config.urlWeb),
    stockage,
    reception: new ReceptionSurDisque(),
    analyseur: new AnalyseurFfprobe(),
    taches: file,
  };

  const casDUsage = construireCasDUsage(dependances);

  const sondes: Sondes = {
    base: () => connexion.joignable(),
    stockage: () => stockage.joignable(),
    taches: () => file.joignable(),
  };

  return { casDUsage, sondes, connexion, file };
}

type Dependances = Depots & {
  readonly uniteDeTravail: UniteDeTravailDrizzle;
  readonly horloge: HorlogeSysteme;
  readonly ids: IdentifiantsTypeId;
  readonly jetons: JetonsCrypto;
  readonly chiffreur: ChiffreurAesGcm;
  readonly hacheur: HacheurArgon2;
  readonly messagerie: MessagerieSmtp;
  readonly adresses: ReturnType<typeof adressesWeb>;
  readonly stockage: StockageS3;
  readonly reception: ReceptionSurDisque;
  readonly analyseur: AnalyseurFfprobe;
  readonly taches: FilePgBoss;
};

/** Les cas d'usage des comptes, des profils, des sessions et des invités (lignes 1 à 28). */
function casDUsageDesComptes(dependances: Dependances) {
  return {
    creerCompte: new CreerCompte(dependances),
    lireMonCompte: new LireMonCompte(dependances),
    modifierMonCompte: new ModifierMonCompte(dependances),
    changerMotDePasse: new ChangerMotDePasse(dependances),
    changerEmail: new ChangerEmail(dependances),
    confirmerEmail: new ConfirmerEmail(dependances),
    lirePreferences: new LirePreferences(dependances),
    lireStockage: new LireStockage(dependances),
    lireBibliotheque: new LireBibliotheque(dependances),
    demanderSuppressionCompte: new DemanderSuppressionCompte(dependances),
    demanderExport: new DemanderExport(dependances),
    lireExport: new LireExport(dependances),
    lireArtiste: new LireArtiste(dependances),
    listerSonsArtiste: new ListerSonsArtiste(dependances),
    listerProjetsArtiste: new ListerProjetsArtiste(dependances),
    modifierMonProfil: new ModifierMonProfil(dependances),
    remplacerImageProfil: new RemplacerImageProfil(dependances),
    annulerSuppressionCompte: new AnnulerSuppressionCompte(dependances),
    remplacerPreferences: new RemplacerPreferences(dependances),
    lirePreferencesNotifications: new LirePreferencesNotifications(dependances),
    remplacerPreferencesNotifications: new RemplacerPreferencesNotifications(dependances),
    ouvrirSession: new OuvrirSession(dependances),
    fermerSession: new FermerSession(dependances),
    demanderLienConnexion: new DemanderLienConnexion(dependances),
    utiliserLienConnexion: new UtiliserLienConnexion(dependances),
    identifier: new Identifier(dependances),
    creerInvite: new CreerInvite(dependances),
    modifierMonInvite: new ModifierMonInvite(dependances),
  };
}

/** Chaque cas d'usage, avec les adaptateurs dont il a besoin. */
function construireCasDUsage(dependances: Dependances): CasDUsage {
  return {
    ...casDUsageDesComptes(dependances),
    creerSon: new CreerSon(dependances),
    listerSons: new ListerSons(dependances),
    lireSon: new LireSon(dependances),
    modifierSon: new ModifierSon(dependances),
    supprimerSon: new SupprimerSon(dependances),
    deposerPochetteSon: new DeposerPochetteSon(dependances),
    listerVersions: new ListerVersions(dependances),
    creerVersion: new CreerVersion(dependances),
    deposerAudio: new DeposerAudio(dependances),
    lireVersion: new LireVersion(dependances),
    modifierVersion: new ModifierVersion(dependances),
    supprimerVersion: new SupprimerVersion(dependances),
    ordonnerVersions: new OrdonnerVersions(dependances),
    creerPartage: new CreerPartage(dependances),
    listerPartages: new ListerPartages(dependances),
    ouvrirPartage: new OuvrirPartage(dependances),
    lireSuiviDuPartage: new LireSuiviDuPartage(dependances),
    revoquerPartage: new RevoquerPartage(dependances),
    supprimerPartage: new SupprimerPartage(dependances),
    demanderNouveauLien: new DemanderNouveauLien(dependances),
    listerDemandesLien: new ListerDemandesLien(dependances),
    ouvrirEcoute: new OuvrirEcoute(dependances),
    lireEcoute: new LireEcoute(dependances),
    changerVersionEcoute: new ChangerVersionEcoute(dependances),
    enregistrerSegment: new EnregistrerSegment(dependances),
    commenterSon: new CommenterSon(dependances),
    listerCommentaires: new ListerCommentaires(dependances),
    supprimerCommentaire: new SupprimerCommentaire(dependances),
    creerSondage: new CreerSondage(dependances),
    listerSondages: new ListerSondages(dependances),
    lireSondage: new LireSondage(dependances),
    voter: new Voter(dependances),
    changerVote: new ChangerVote(dependances),
    lireResultats: new LireResultats(dependances),
    cloreSondage: new CloreSondage(dependances),
    creerProjet: new CreerProjet(dependances),
    listerProjets: new ListerProjets(dependances),
    lireProjet: new LireProjet(dependances),
    modifierProjet: new ModifierProjet(dependances),
    supprimerProjet: new SupprimerProjet(dependances),
    deposerPochetteProjet: new DeposerPochetteProjet(dependances),
    listerSonsDuProjet: new ListerSonsDuProjet(dependances),
    remplacerSonsDuProjet: new RemplacerSonsDuProjet(dependances),
    validerTracklist: new ValiderTracklist(dependances),
    deverrouillerTracklist: new DeverrouillerTracklist(dependances),
    listerProjetsDuSon: new ListerProjetsDuSon(dependances),
    lireStatistiquesSon: new LireStatistiquesSon(dependances),
    comparerVersions: new ComparerVersions(dependances),
    lireClassement: new LireClassement(dependances),
    lireStatistiquesProjet: new LireStatistiquesProjet(dependances),
  };
}
