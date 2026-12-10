import {
  CreerCompte,
  CreerInvite,
  DemanderLienConnexion,
  FermerSession,
  Identifier,
  LireMonCompte,
  ModifierMonCompte,
  ModifierMonInvite,
  OuvrirSession,
  UtiliserLienConnexion,
} from "../../src/index.js";

import { DepotsEnMemoire } from "./depots-en-memoire.js";
import {
  ADRESSES_WEB_TEST,
  HacheurFactice,
  HorlogeFixe,
  IdsSequentiels,
  JetonsPrevisibles,
  MessagerieEnMemoire,
} from "./services.js";

import type { AccesPartage, Compte, Email, Prenom } from "../../src/index.js";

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
  readonly hacheur = new HacheurFactice();
  readonly messagerie = new MessagerieEnMemoire();
  readonly adresses = ADRESSES_WEB_TEST;

  private readonly dependances = {
    comptes: this.depots.comptes,
    sessions: this.depots.sessions,
    liensConnexion: this.depots.liensConnexion,
    invites: this.depots.invites,
    partages: this.depots.partages,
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
    ouvrirSession: new OuvrirSession(this.dependances),
    fermerSession: new FermerSession(this.dependances),
    demanderLienConnexion: new DemanderLienConnexion(this.dependances),
    utiliserLienConnexion: new UtiliserLienConnexion(this.dependances),
    identifier: new Identifier(this.dependances),
    creerInvite: new CreerInvite(this.dependances),
    modifierMonInvite: new ModifierMonInvite(this.dependances),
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

  /** Un partage ; renvoie son jeton en clair, comme le présenterait le lien. */
  partage(surcharges: Partial<AccesPartage> = {}, jeton = JETON_PARTAGE_TEST): string {
    const partage: AccesPartage = {
      id: this.ids.generer("partage"),
      artisteId: "u_00000000000000000000000000",
      nomSceneArtiste: "Nayan",
      expireLe: null,
      revoqueLe: null,
      ecoutesMax: null,
      ecoutesUtilisees: 0,
      anonymatAutorise: true,
      ...surcharges,
    };
    this.depots.partages.lignes.set(this.jetons.empreinte(jeton), partage);
    return jeton;
  }
}
