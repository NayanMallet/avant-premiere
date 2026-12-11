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

/**
 * La couleur d'une barre selon ses réécoutes (0 à 1 du maximum) : de
 * « peu rejoué » à « beaucoup rejoué » en passant par le violet de la maquette.
 */
export function couleurChaleur(part: number): string {
  const t = Math.min(1, Math.max(0, part));
  if (t <= 0.5) {
    return `color-mix(in oklab, var(--chaleur-1) ${String(Math.round(t * 200))}%, var(--chaleur-0))`;
  }
  return `color-mix(in oklab, var(--chaleur-2) ${String(Math.round((t - 0.5) * 200))}%, var(--chaleur-1))`;
}

/** Le maximum des lectures sur chacune des `nombre` tranches égales du son. */
export function lecturesParBarre(
  valeurs: readonly number[],
  pasMs: number,
  dureeMs: number,
  nombre: number,
): number[] {
  return Array.from({ length: nombre }, (_, index) =>
    maxSur(valeurs, pasMs, {
      libelle: "",
      debutMs: (index * dureeMs) / nombre,
      finMs: Math.max((index * dureeMs) / nombre + 1, ((index + 1) * dureeMs) / nombre),
    }),
  );
}

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const JOUR = 24 * HEURE;

/** « à l'instant », « il y a 5 min », « il y a 5 h », « hier », « il y a 3 j ». */
export function ilYA(date: Date, maintenant: Date): string {
  const ecart = Math.max(0, maintenant.getTime() - date.getTime());
  if (ecart < MINUTE) return "à l’instant";
  if (ecart < HEURE) return `il y a ${String(Math.floor(ecart / MINUTE))} min`;
  if (ecart < JOUR) return `il y a ${String(Math.floor(ecart / HEURE))} h`;
  if (ecart < 2 * JOUR) return "hier";
  return `il y a ${String(Math.floor(ecart / JOUR))} j`;
}

/** Un commentaire posé sur la timeline : sa pastille, au moment du son qu'il vise. */
export interface Marqueur {
  readonly id: string;
  readonly initiale: string;
  readonly positionMs: number;
  readonly fond: string;
  readonly texte: string;
}

/** Les pastilles des proches de la maquette : une couleur stable par prénom. */
const PASTILLES = [
  { fond: "#F9A8D4", texte: "#4A0D2B" },
  { fond: "#93C5FD", texte: "#0B2A55" },
  { fond: "#FCD34D", texte: "#4A3000" },
  { fond: "#86EFAC", texte: "#053B1C" },
  { fond: "#C4B5FD", texte: "#25125C" },
  { fond: "#FDBA74", texte: "#4A1E00" },
] as const;

export function pastille(nom: string): { readonly fond: string; readonly texte: string } {
  let somme = 0;
  for (const caractere of nom) somme = (somme * 31 + (caractere.codePointAt(0) ?? 0)) % 9973;
  return PASTILLES[somme % PASTILLES.length] ?? PASTILLES[0];
}

/** « Anonyme », le prénom, ou « Un proche » s'il n'en a pas donné. */
export function nomAuteur(auteur: {
  readonly prenom: string | null;
  readonly anonyme: boolean;
}): string {
  if (auteur.anonyme) return "Anonyme";
  return auteur.prenom ?? "Un proche";
}

interface VersionComparee {
  readonly libelle: string;
  readonly votes: number;
  readonly tauxEcouteComplete: number | null;
}

/**
 * « Le Mix 1 mène : 62 % des votes et 5 points d'écoute complète en plus. »
 * Rien sans vote, ni quand deux versions sont à égalité.
 */
export function lectureComparaison(versions: readonly VersionComparee[]): string | undefined {
  const total = versions.reduce((somme, version) => somme + version.votes, 0);
  const [premiere, seconde] = versions.toSorted((a, b) => b.votes - a.votes);
  if (premiere === undefined || seconde === undefined || premiere.votes === seconde.votes) return;
  const nom = premiere.libelle.split(" · ")[0] ?? premiere.libelle;
  const votes = `${pourcentage(premiere.votes / total)} des votes`;
  if (premiere.tauxEcouteComplete === null || seconde.tauxEcouteComplete === null) {
    return `${nom} mène : ${votes}.`;
  }
  const ecart = Math.round((premiere.tauxEcouteComplete - seconde.tauxEcouteComplete) * 100);
  if (ecart === 0) return `${nom} mène : ${votes}, à écoute complète égale.`;
  const points = `${String(Math.abs(ecart))} point${Math.abs(ecart) > 1 ? "s" : ""}`;
  return `${nom} mène : ${votes} et ${points} d’écoute complète ${ecart > 0 ? "en plus" : "en moins"}.`;
}
