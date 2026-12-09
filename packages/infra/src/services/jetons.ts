import { createHash, randomBytes } from "node:crypto";

import type { GenerateurJetons } from "@avant-premiere/core";

/**
 * Jetons secrets tirés de l'aléa cryptographique du système, encodés en
 * base64url ; seule leur empreinte SHA-256 est stockée. Un jeton de 256 bits
 * n'a pas besoin d'un hachage lent : il ne se devine pas par force brute.
 */
export class JetonsCrypto implements GenerateurJetons {
  generer(octets: number): string {
    return randomBytes(octets).toString("base64url");
  }

  empreinte(jeton: string): string {
    return createHash("sha256").update(jeton, "utf8").digest("hex");
  }
}
