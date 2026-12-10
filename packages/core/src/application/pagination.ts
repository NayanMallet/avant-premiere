/** Une page demandée (`?page`, `?limit`), déjà validée par le contrat. */
export interface Page {
  readonly page: number;
  readonly limit: number;
}

export const PAGE_PAR_DEFAUT: Page = { page: 1, limit: 20 };

export interface PageDe<T> {
  readonly elements: readonly T[];
  readonly total: number;
}

/** Décalage SQL d'une page. */
export function decalage(page: Page): number {
  return (page.page - 1) * page.limit;
}
