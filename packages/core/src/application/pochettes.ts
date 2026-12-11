import type { StockageFichiers, UrlSignee } from "./ports/services.js";

/** L'URL signée d'une image rangée dans le stockage, ou null s'il n'y en a pas. */
export async function urlImage(
  stockage: Pick<StockageFichiers, "urlSignee">,
  cle: string | null,
): Promise<UrlSignee | null> {
  return cle === null ? null : await stockage.urlSignee(cle);
}

/**
 * Ajoute à chaque élément d'une liste l'URL signée de sa pochette : les
 * écrans de liste (sons, projets, liens partagés) montrent l'image de
 * l'artiste, pas seulement l'écran de modification.
 */
export async function avecPochettes<T>(
  stockage: Pick<StockageFichiers, "urlSignee">,
  elements: readonly T[],
  cleDe: (element: T) => string | null,
): Promise<readonly (T & { readonly pochette: UrlSignee | null })[]> {
  return await Promise.all(
    elements.map(async (element) => ({
      ...element,
      pochette: await urlImage(stockage, cleDe(element)),
    })),
  );
}
