import { readFileSync } from "node:fs";

import { parse } from "csv-parse/sync";

/** Une ligne de l'onglet « Points d'entrée ». */
export interface LigneTable {
  readonly numero: number;
  readonly methode: string;
  readonly chemin: string;
  readonly succes: string;
  readonly erreurs: readonly ErreurPrevue[];
  readonly version: "V1" | "V2";
}

export interface ErreurPrevue {
  readonly statut: number;
  readonly slug: string;
}

/** Une ligne de l'onglet « Erreurs ». */
export interface TypeErreur {
  readonly slug: string;
  readonly statut: number;
  readonly titre: string;
}

const lireCsv = (fichier: string): Record<string, string>[] =>
  parse(readFileSync(new URL(`../table/${fichier}`, import.meta.url), "utf8"), {
    columns: true,
    skip_empty_lines: true,
  });

/** « 409 deja-vote · 422 option-inconnue » → [{409, deja-vote}, {422, option-inconnue}] */
export function lireErreursPrevues(texte: string): ErreurPrevue[] {
  return texte
    .split("·")
    .map((morceau) => /^(\d{3}) ([a-z-]+)$/.exec(morceau.trim()))
    .filter((m): m is RegExpExecArray => m !== null)
    .map(([, statut = "", slug = ""]) => ({ statut: Number(statut), slug }));
}

export function lirePointsEntree(): LigneTable[] {
  return lireCsv("points-entree.csv").map((ligne) => ({
    numero: Number(ligne["#"]),
    methode: (ligne["Méthode"] ?? "").toLowerCase(),
    chemin: ligne.Chemin ?? "",
    succes: ligne["Succès"] ?? "",
    erreurs: lireErreursPrevues(ligne["Erreurs prévues (type problem details)"] ?? ""),
    version: ligne.Version === "V2" ? "V2" : "V1",
  }));
}

export function lireTypesErreur(): TypeErreur[] {
  return lireCsv("erreurs.csv").map((ligne) => ({
    slug: ligne["Type (https://api.avant-premiere.example/problemes/…)"] ?? "",
    statut: Number(ligne.Statut),
    titre: ligne.Titre ?? "",
  }));
}

export function lireCodesRegles(): string[] {
  return lireCsv("regles-metier.csv").map((ligne) => ligne["#"] ?? "");
}
