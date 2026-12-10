const JOUR_MS = 86_400_000;

const FORMAT_SORTIE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** « 27 mars 2027 » pour une date de sortie (AAAA-MM-JJ). */
export function dateSortie(jour: string): string {
  return FORMAT_SORTIE.format(new Date(`${jour}T00:00:00Z`));
}

/** Jours entiers d'aujourd'hui (UTC) à la sortie : le compte à rebours J−N. */
export function joursAvant(jour: string, maintenant = new Date()): number {
  const aujourdhui = Date.UTC(
    maintenant.getUTCFullYear(),
    maintenant.getUTCMonth(),
    maintenant.getUTCDate(),
  );
  return Math.max(0, Math.round((Date.parse(`${jour}T00:00:00Z`) - aujourdhui) / JOUR_MS));
}

/** « instagram.com » : l'hôte d'un lien, pour le montrer à côté de son libellé. */
export function hote(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./u, "");
  } catch {
    return url;
  }
}

/** Les genres saisis « rap, pop » : sans vide, sans doublon (casse ignorée), 5 au plus. */
export function genresDepuisTexte(texte: string): string[] {
  const vus = new Set<string>();
  const genres: string[] = [];
  for (const brut of texte.split(",")) {
    const genre = brut.trim();
    if (genre === "" || vus.has(genre.toLowerCase())) continue;
    vus.add(genre.toLowerCase());
    genres.push(genre);
  }
  return genres;
}
