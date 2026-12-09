import { PREFIXES_ID } from "../../src/index.js";

import type {
  AdressesWeb,
  GenerateurIds,
  GenerateurJetons,
  HacheurMotDePasse,
  Horloge,
  Identifiants,
  MessageLienConnexion,
  Messagerie,
  MotDePasse,
  TypeIdentifiant,
} from "../../src/index.js";

/** Horloge arrêtée, que le test avance à la main : aucun sleep. */
export class HorlogeFixe implements Horloge {
  constructor(private instant = new Date("2026-12-11T09:00:00.000Z")) {}

  maintenant(): Date {
    return new Date(this.instant.getTime());
  }

  avancer(millisecondes: number): void {
    this.instant = new Date(this.instant.getTime() + millisecondes);
  }
}

/** TypeID déterministes : un compteur encodé sur 26 caractères base32. */
export class IdsSequentiels implements GenerateurIds {
  private compteur = 0;

  generer<T extends TypeIdentifiant>(type: T): Identifiants[T] {
    this.compteur += 1;
    const suffixe = this.compteur.toString(32).padStart(26, "0");
    return `${PREFIXES_ID[type]}_${suffixe}` as Identifiants[T];
  }
}

/** Jetons prévisibles et empreinte lisible : les tests peuvent les relire. */
export class JetonsPrevisibles implements GenerateurJetons {
  private compteur = 0;

  generer(octets: number): string {
    this.compteur += 1;
    // base64url : 4 caractères pour 3 octets, arrondi au-dessus.
    const longueur = Math.ceil((octets * 4) / 3);
    return `jeton${String(this.compteur)}`.padEnd(longueur, "x");
  }

  empreinte(jeton: string): string {
    return `empreinte(${jeton})`;
  }
}

export class HacheurFactice implements HacheurMotDePasse {
  verificationsFactices = 0;

  hacher(motDePasse: MotDePasse): Promise<string> {
    return Promise.resolve(`hache(${motDePasse})`);
  }

  verifier(motDePasse: string, empreinte: string): Promise<boolean> {
    return Promise.resolve(empreinte === `hache(${motDePasse})`);
  }

  verifierFactice(): Promise<void> {
    this.verificationsFactices += 1;
    return Promise.resolve();
  }
}

export class MessagerieEnMemoire implements Messagerie {
  readonly liensConnexion: MessageLienConnexion[] = [];

  envoyerLienConnexion(message: MessageLienConnexion): Promise<void> {
    this.liensConnexion.push(message);
    return Promise.resolve();
  }

  /** Le jeton du dernier lien envoyé, tel que la personne le lirait dans l'e-mail. */
  dernierJeton(): string {
    const dernier = this.liensConnexion.at(-1);
    if (dernier === undefined) throw new Error("Aucun lien de connexion envoyé.");
    return dernier.url.slice(dernier.url.lastIndexOf("/") + 1);
  }
}

export const ADRESSES_WEB_TEST: AdressesWeb = {
  lienConnexion: (jeton) => `https://web.test/connexion/lien/${jeton}`,
};
