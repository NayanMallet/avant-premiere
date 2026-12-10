import type {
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
}

/** Sondes de disponibilité (/sante/pret). */
export interface Sondes {
  base(): Promise<boolean>;
  stockage(): Promise<boolean>;
  taches(): Promise<boolean>;
}
