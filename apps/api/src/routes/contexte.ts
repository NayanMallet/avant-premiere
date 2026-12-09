import type { Limite } from "../application.js";
import type { SchemasOperation } from "../contrat/contrat.js";
import type { IdOperation } from "../contrat/types.js";
import type { RegistreMethodes } from "../http/routes-contrat.js";

export interface ContexteRoutes {
  readonly contrat: ReadonlyMap<string, SchemasOperation>;
  readonly registre: RegistreMethodes;
  /** Préfixe de version des chemins (`/v1`), pour les en-têtes Location. */
  readonly prefixe: string;
  /** Limites de débit propres à certaines opérations (OWASP API2 et API6). */
  readonly limitesRenforcees: Readonly<Partial<Record<IdOperation, Limite>>>;
}
