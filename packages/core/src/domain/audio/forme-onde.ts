/**
 * Forme d'onde d'une version, au format JSON d'audiowaveform (version 2), que
 * savent lire les lecteurs web (peaks.js, wavesurfer). Calcul pur : le worker
 * fournit les échantillons PCM mono décodés par ffmpeg (ADR 0013).
 */
export interface FormeOnde {
  readonly version: 2;
  readonly channels: 1;
  readonly sample_rate: number;
  readonly samples_per_pixel: number;
  readonly bits: 8;
  readonly length: number;
  /** Paires [min, max] par point, de -128 à 127. */
  readonly data: readonly number[];
}

/** Fréquence d'échantillonnage demandée à ffmpeg pour le calcul : la forme suffit. */
export const FREQUENCE_FORME_ONDE = 8000;
/** Résolution : 50 points par seconde, de quoi dessiner un son de 3 min sur 9 000 px. */
export const POINTS_PAR_SECONDE = 50;

const AMPLITUDE_16_BITS = 32_768;
const AMPLITUDE_8_BITS = 128;
const VALEUR_8_BITS_MAX = 127;

function versHuitBits(echantillon: number): number {
  return Math.min(
    VALEUR_8_BITS_MAX,
    Math.round((echantillon / AMPLITUDE_16_BITS) * AMPLITUDE_8_BITS),
  );
}

export function calculerFormeOnde(
  echantillons: Int16Array,
  frequence: number = FREQUENCE_FORME_ONDE,
  pointsParSeconde: number = POINTS_PAR_SECONDE,
): FormeOnde {
  const parPoint = Math.max(1, Math.floor(frequence / pointsParSeconde));
  const points = Math.ceil(echantillons.length / parPoint);
  const data: number[] = [];
  for (let point = 0; point < points; point += 1) {
    let min = 0;
    let max = 0;
    const fin = Math.min(echantillons.length, (point + 1) * parPoint);
    for (let index = point * parPoint; index < fin; index += 1) {
      const echantillon = echantillons[index] ?? 0;
      if (echantillon < min) min = echantillon;
      if (echantillon > max) max = echantillon;
    }
    data.push(versHuitBits(min), versHuitBits(max));
  }
  return {
    version: 2,
    channels: 1,
    sample_rate: frequence,
    samples_per_pixel: parPoint,
    bits: 8,
    length: points,
    data,
  };
}
