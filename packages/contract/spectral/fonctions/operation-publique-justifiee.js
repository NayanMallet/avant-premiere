/**
 * Une opération qui n'exige aucune authentification (security: []) doit le
 * justifier dans x-acces-public. Les opérations où l'anonymat n'est qu'une option
 * (security contient {}) restent permises : la règle d'accès est dans le cas d'usage.
 *
 * @param {{ security?: unknown[], "x-acces-public"?: string }} operation
 * @returns {{ message: string }[]}
 */
export default function operationPubliqueJustifiee(operation) {
  const publique = Array.isArray(operation.security) && operation.security.length === 0;
  const justification = operation["x-acces-public"];
  if (publique && (typeof justification !== "string" || justification.length === 0)) {
    return [{ message: "Opération publique sans justification x-acces-public." }];
  }
  if (!publique && justification !== undefined) {
    return [{ message: "x-acces-public sur une opération protégée." }];
  }
  return [];
}
