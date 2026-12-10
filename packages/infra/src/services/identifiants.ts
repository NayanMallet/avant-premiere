import { PREFIXES_ID } from "@avant-premiere/core";
import { typeid } from "typeid-js";

import type { GenerateurIds, Identifiants, TypeIdentifiant } from "@avant-premiere/core";

/**
 * TypeID : un préfixe lisible et un UUIDv7 encodé en base32 (26 caractères).
 * Triables par date de création, non devinables (74 bits d'aléa).
 */
export class IdentifiantsTypeId implements GenerateurIds {
  generer<T extends TypeIdentifiant>(type: T): Identifiants[T] {
    return typeid(PREFIXES_ID[type]).toString() as Identifiants[T];
  }
}
