import { formaterPosition } from "@/shared/lib/temps";

/** 0,82 → « 82 % » ; null (aucune écoute jouée) → « — ». */
export function pourcentage(taux: number | null | undefined): string {
  if (taux === null || taux === undefined) return "—";
  return `${String(Math.round(taux * 100))} %`;
}

export interface Partie {
  readonly libelle: string;
  readonly debutMs: number;
  readonly finMs: number;
}

const DECOUPE_MS = 30_000;

/**
 * Les parties du son pour le tableau de données : ses sections quand
 * l'artiste les a saisies, sinon des tranches de 30 s.
 */
export function parties(
  sections: readonly { readonly libelle: string; readonly debutMs: number }[],
  dureeMs: number,
): readonly Partie[] {
  const debuts =
    sections.length > 0
      ? sections.map((section) => ({ libelle: section.libelle, debutMs: section.debutMs }))
      : Array.from({ length: Math.ceil(dureeMs / DECOUPE_MS) }, (_, index) => ({
          libelle: formaterPosition(index * DECOUPE_MS),
          debutMs: index * DECOUPE_MS,
        }));
  return debuts.map((partie, index) => ({
    ...partie,
    finMs: debuts[index + 1]?.debutMs ?? dureeMs,
  }));
}

/** Le maximum d'un tableau de lectures sur [debutMs, finMs[, par tranches d'une seconde. */
export function maxSur(valeurs: readonly number[], pasMs: number, partie: Partie): number {
  const tranche = valeurs.slice(
    Math.floor(partie.debutMs / pasMs),
    Math.ceil(partie.finMs / pasMs),
  );
  return Math.max(0, ...tranche);
}

/** La part encore à l'écoute au début d'une partie (rétention), ou null sans donnée. */
export function partAu(
  retention: readonly { readonly positionMs: number; readonly part: number }[],
  positionMs: number,
): number | null {
  let trouve: number | null = null;
  for (const point of retention) {
    if (point.positionMs > positionMs) break;
    trouve = point.part;
  }
  return trouve;
}
