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
} from "@avant-premiere/core";
import {
  adressesWeb,
  connecterBase,
  depotsDrizzle,
  HacheurArgon2,
  HorlogeSysteme,
  IdentifiantsTypeId,
  JetonsCrypto,
  MessagerieSmtp,
  UniteDeTravailDrizzle,
} from "@avant-premiere/infra";

import type { CasDUsage, Sondes } from "./cas-d-usage.js";
import type { Config } from "./config.js";
import type { ConnexionBase } from "@avant-premiere/infra";

const DELAI_SONDE_MS = 2000;

async function stockageJoignable(url: string): Promise<boolean> {
  try {
    const reponse = await fetch(new URL("/health", url), {
      signal: AbortSignal.timeout(DELAI_SONDE_MS),
    });
    return reponse.ok;
  } catch {
    return false;
  }
}

export interface Composition {
  readonly casDUsage: CasDUsage;
  readonly sondes: Sondes;
  readonly connexion: ConnexionBase;
}

/**
 * Racine de composition de l'API : le seul endroit qui connaît à la fois les
 * cas d'usage et les adaptateurs. Injection par constructeur, sans conteneur.
 */
export function composer(config: Config): Composition {
  const connexion = connecterBase({ url: config.urlBase });
  const depots = depotsDrizzle(connexion.base);
  const dependances = {
    ...depots,
    uniteDeTravail: new UniteDeTravailDrizzle(connexion.base),
    horloge: new HorlogeSysteme(),
    ids: new IdentifiantsTypeId(),
    jetons: new JetonsCrypto(),
    hacheur: new HacheurArgon2(),
    messagerie: new MessagerieSmtp(config.smtp),
    adresses: adressesWeb(config.urlWeb),
  };

  const casDUsage: CasDUsage = {
    creerCompte: new CreerCompte(dependances),
    lireMonCompte: new LireMonCompte(dependances),
    modifierMonCompte: new ModifierMonCompte(dependances),
    ouvrirSession: new OuvrirSession(dependances),
    fermerSession: new FermerSession(dependances),
    demanderLienConnexion: new DemanderLienConnexion(dependances),
    utiliserLienConnexion: new UtiliserLienConnexion(dependances),
    identifier: new Identifier(dependances),
    creerInvite: new CreerInvite(dependances),
    modifierMonInvite: new ModifierMonInvite(dependances),
  };

  const sondes: Sondes = {
    base: () => connexion.joignable(),
    stockage: () => stockageJoignable(config.urlStockage),
    // La file de tâches (pg-boss, jalon M2) vit dans PostgreSQL : elle répond si la base répond.
    taches: () => connexion.joignable(),
  };

  return { casDUsage, sondes, connexion };
}
