import type { Decision, TypeProjet } from "./types";

export const LIBELLES_TYPE: Readonly<Record<TypeProjet, string>> = { ep: "EP", album: "Album" };

export const DECISIONS: readonly {
  readonly valeur: Decision;
  readonly libelle: string;
  readonly detail: string;
}[] = [
  { valeur: "candidat", libelle: "Candidat", detail: "En lice, pas encore décidé." },
  { valeur: "retenu", libelle: "Retenu", detail: "Ajouté à la tracklist." },
  { valeur: "ecarte", libelle: "Écarté", detail: "Retiré de la tracklist." },
];

export const LIBELLES_DECISION: Readonly<Record<Decision, string>> = {
  candidat: "Candidat",
  retenu: "Retenu",
  ecarte: "Écarté",
};

/** 0,82 → « 82 % » ; null (aucune écoute jouée) → « — ». */
export function pourcentage(taux: number | null | undefined): string {
  if (taux === null || taux === undefined) return "—";
  return `${String(Math.round(taux * 100))} %`;
}

const JOUR_MS = 86_400_000;

/** « Sortie prévue le 27 mars · J−109 », depuis une date AAAA-MM-JJ. */
export function sortiePrevue(date: string | null | undefined, maintenant = new Date()): string {
  if (date === null || date === undefined) return "Pas de date de sortie";
  const sortie = new Date(`${date}T00:00:00`);
  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(sortie);
  const ecart = Math.ceil((sortie.getTime() - maintenant.getTime()) / JOUR_MS);
  const compte = ecart > 0 ? ` · J−${String(ecart)}` : "";
  return `Sortie prévue le ${jour}${compte}`;
}

/** « 6 candidats pour 4 places » : où en est la sélection. */
export function selection(candidats: number, places: number | null | undefined): string {
  const sons = `${String(candidats)} ${candidats > 1 ? "candidats" : "candidat"}`;
  if (places === null || places === undefined) return sons;
  return `${sons} pour ${String(places)} ${places > 1 ? "places" : "place"}`;
}
