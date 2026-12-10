/**
 * La forme d'onde calculée par le worker (JSON audiowaveform, 8 bits, une
 * paire min/max par point) réduite au nombre de barres de la frise.
 */
export interface FormeOndeJson {
  readonly bits?: number;
  readonly data: readonly number[];
}

/** Hauteurs en pourcentage (12 à 100), une par barre ; null si le JSON est inutilisable. */
export function barresDepuisFormeOnde(forme: FormeOndeJson, nombreBarres: number): number[] | null {
  const points = Math.floor(forme.data.length / 2);
  if (points === 0 || nombreBarres <= 0) return null;
  const amplitudes = Array.from({ length: nombreBarres }, (_, barre) => {
    const debut = Math.floor((barre * points) / nombreBarres);
    const fin = Math.max(debut + 1, Math.floor(((barre + 1) * points) / nombreBarres));
    let crete = 0;
    for (let point = debut; point < fin && point < points; point += 1) {
      const min = Math.abs(forme.data[point * 2] ?? 0);
      const max = Math.abs(forme.data[point * 2 + 1] ?? 0);
      crete = Math.max(crete, min, max);
    }
    return crete;
  });
  const plusHaute = Math.max(...amplitudes);
  if (plusHaute === 0) return amplitudes.map(() => 12);
  return amplitudes.map((amplitude) => Math.round(12 + (88 * amplitude) / plusHaute));
}
