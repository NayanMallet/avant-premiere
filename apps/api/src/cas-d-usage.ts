import type {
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
}

export type EtatDependance = "ok" | "ko";

/** Sondes de disponibilité (/sante/pret). */
export interface Sondes {
  base(): Promise<boolean>;
  stockage(): Promise<boolean>;
  taches(): Promise<boolean>;
}
