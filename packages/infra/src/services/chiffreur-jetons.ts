import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import type { ChiffreurJetons } from "@avant-premiere/core";

const ALGORITHME = "aes-256-gcm";
const OCTETS_CLE = 32;
/** 96 bits : la taille de nonce recommandée pour GCM (NIST SP 800-38D). */
const OCTETS_NONCE = 12;
const OCTETS_ETIQUETTE = 16;
const VERSION = "v1";

/**
 * Copies chiffrées des jetons de partage (ADR 0014) : AES-256-GCM, nonce tiré
 * au hasard à chaque chiffrement, étiquette d'authentification vérifiée au
 * déchiffrement. Format : `v1.<nonce>.<étiquette>.<chiffré>`, en base64url.
 */
export class ChiffreurAesGcm implements ChiffreurJetons {
  private readonly cle: Buffer;

  constructor(cleBase64: string) {
    this.cle = Buffer.from(cleBase64, "base64");
    if (this.cle.length !== OCTETS_CLE) {
      throw new Error(`La clé de chiffrement des jetons doit faire ${String(OCTETS_CLE)} octets.`);
    }
  }

  chiffrer(jeton: string): string {
    const nonce = randomBytes(OCTETS_NONCE);
    const chiffreur = createCipheriv(ALGORITHME, this.cle, nonce, {
      authTagLength: OCTETS_ETIQUETTE,
    });
    const chiffre = Buffer.concat([chiffreur.update(jeton, "utf8"), chiffreur.final()]);
    return [VERSION, nonce, chiffreur.getAuthTag(), chiffre]
      .map((partie) => (typeof partie === "string" ? partie : partie.toString("base64url")))
      .join(".");
  }

  dechiffrer(copie: string): string {
    const [version, nonce, etiquette, chiffre] = copie.split(".");
    if (
      version !== VERSION ||
      nonce === undefined ||
      etiquette === undefined ||
      chiffre === undefined
    ) {
      throw new Error("Copie chiffrée illisible.");
    }
    const dechiffreur = createDecipheriv(ALGORITHME, this.cle, Buffer.from(nonce, "base64url"), {
      authTagLength: OCTETS_ETIQUETTE,
    });
    dechiffreur.setAuthTag(Buffer.from(etiquette, "base64url"));
    return Buffer.concat([
      dechiffreur.update(Buffer.from(chiffre, "base64url")),
      dechiffreur.final(),
    ]).toString("utf8");
  }
}
