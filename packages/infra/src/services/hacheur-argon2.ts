import { hash, verify } from "@node-rs/argon2";

import type { HacheurMotDePasse, MotDePasse } from "@avant-premiere/core";
import type { Options } from "@node-rs/argon2";

/**
 * Paramètres argon2id recommandés par l'OWASP (Password Storage Cheat Sheet) :
 * 19 Mio de mémoire, 2 passes, 1 fil.
 */
export const PARAMETRES_ARGON2: Options = {
  // Algorithme par défaut de @node-rs/argon2 : argon2id (vérifié par un test).
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

export class HacheurArgon2 implements HacheurMotDePasse {
  /** Empreinte d'un mot de passe que personne ne connaît, calculée une fois. */
  private empreinteFactice: Promise<string> | undefined;

  constructor(private readonly parametres: Options = PARAMETRES_ARGON2) {}

  hacher(motDePasse: MotDePasse): Promise<string> {
    return hash(motDePasse, this.parametres);
  }

  async verifier(motDePasse: string, empreinte: string): Promise<boolean> {
    try {
      return await verify(empreinte, motDePasse);
    } catch {
      // Empreinte illisible : on refuse sans rien dire de plus.
      return false;
    }
  }

  async verifierFactice(motDePasse: string): Promise<void> {
    this.empreinteFactice ??= hash("aucun compte n'a ce mot de passe", this.parametres);
    await this.verifier(motDePasse, await this.empreinteFactice);
  }
}
