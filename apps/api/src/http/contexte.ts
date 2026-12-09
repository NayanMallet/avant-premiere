import type { SchemasOperation } from "../contrat/contrat.js";
import type { IdOperation } from "../contrat/types.js";

/** Une limite de débit : au plus `max` requêtes par fenêtre glissante. */
export interface Limite {
  readonly max: number;
  readonly fenetreMs: number;
}

/** Méthodes déclarées par chemin : sert à répondre 405 avec l'en-tête Allow. */
export type RegistreMethodes = Map<string, Set<string>>;

/** Ce que les routes partagent : le contrat chargé, le registre des méthodes et les limites. */
export interface ContexteRoutes {
  readonly contrat: ReadonlyMap<string, SchemasOperation>;
  readonly registre: RegistreMethodes;
  /** Préfixe de version des chemins (`/v1`), pour les en-têtes Location. */
  readonly prefixe: string;
  /** Limites de débit propres à certaines opérations (OWASP API2 et API6). */
  readonly limitesRenforcees: Readonly<Partial<Record<IdOperation, Limite>>>;
}
