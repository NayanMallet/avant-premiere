/**
 * Calculs du recadrage d'une image (pochette, photo, bannière) : l'image
 * couvre toujours le cadre, le zoom part de 1 (image entière dans le plus petit
 * côté) et le centre reste dans l'image. Tout est en pixels de l'image source.
 */
export interface Dimensions {
  readonly largeur: number;
  readonly hauteur: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Cadrage {
  /** Pixels d'écran par pixel d'image. */
  readonly echelle: number;
  readonly centre: Point;
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;

const borner = (valeur: number, min: number, max: number) => Math.min(max, Math.max(min, valeur));

/** L'échelle qui fait couvrir le cadre par l'image, multipliée par le zoom. */
export function echelle(image: Dimensions, cadre: Dimensions, zoom: number): number {
  const couverture = Math.max(cadre.largeur / image.largeur, cadre.hauteur / image.hauteur);
  return couverture * borner(zoom, ZOOM_MIN, ZOOM_MAX);
}

/** Recale le centre pour que l'image déborde du cadre de chaque côté, jamais l'inverse. */
export function cadrer(image: Dimensions, cadre: Dimensions, zoom: number, centre: Point): Cadrage {
  const s = echelle(image, cadre, zoom);
  const demiLargeur = cadre.largeur / (2 * s);
  const demiHauteur = cadre.hauteur / (2 * s);
  return {
    echelle: s,
    centre: {
      x: borner(centre.x, demiLargeur, image.largeur - demiLargeur),
      y: borner(centre.y, demiHauteur, image.hauteur - demiHauteur),
    },
  };
}

/** La zone de l'image source à dessiner dans le fichier final. */
export function zoneSource(
  cadre: Dimensions,
  cadrage: Cadrage,
): { readonly x: number; readonly y: number; readonly largeur: number; readonly hauteur: number } {
  const largeur = cadre.largeur / cadrage.echelle;
  const hauteur = cadre.hauteur / cadrage.echelle;
  return {
    x: cadrage.centre.x - largeur / 2,
    y: cadrage.centre.y - hauteur / 2,
    largeur,
    hauteur,
  };
}

/** Déplace le centre d'un glissement fait à l'écran (le doigt tire l'image). */
export function glisser(cadrage: Cadrage, dx: number, dy: number): Point {
  return { x: cadrage.centre.x - dx / cadrage.echelle, y: cadrage.centre.y - dy / cadrage.echelle };
}
