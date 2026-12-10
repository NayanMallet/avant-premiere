/** Code SQLSTATE d'une violation de contrainte d'unicité. */
const VIOLATION_UNICITE = "23505";

interface ErreurPostgres {
  readonly code?: unknown;
  readonly constraint?: unknown;
}

function estErreurPostgres(valeur: unknown): valeur is ErreurPostgres {
  return typeof valeur === "object" && valeur !== null && "code" in valeur;
}

/**
 * Vrai si l'erreur (ou sa cause : Drizzle enveloppe l'erreur du pilote) est
 * la violation de la contrainte d'unicité nommée.
 */
export function violeUnicite(erreur: unknown, contrainte: string): boolean {
  const candidates = [erreur, erreur instanceof Error ? erreur.cause : undefined];
  return candidates.some(
    (candidate) =>
      estErreurPostgres(candidate) &&
      candidate.code === VIOLATION_UNICITE &&
      candidate.constraint === contrainte,
  );
}
