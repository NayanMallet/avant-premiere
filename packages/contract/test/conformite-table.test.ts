/**
 * Le contrat OpenAPI est-il fidèle à la table des points d'entrée (v1.2) ?
 *
 * La table (CSV dans table/) est la source de vérité tenue avec le cours ; ce test
 * empêche openapi.yaml de s'en écarter sans que l'écart soit écrit ici.
 */
import { describe, expect, it } from "vitest";

import { lireContrat, operations, resoudre, type Operation } from "./contrat.js";
import { lireCodesRegles, lirePointsEntree, lireTypesErreur } from "./table.js";

const contrat = lireContrat();
const table = lirePointsEntree();
const typesErreur = lireTypesErreur();

/** Erreurs que l'onglet « Erreurs » attribue à « tous » les points d'entrée concernés. */
const ERREURS_GENERIQUES = new Set([
  "requete-illisible",
  "format-non-supporte",
  "format-non-acceptable",
  "trop-de-requetes",
  "about:blank",
]);

/**
 * Précisions apportées par le contrat OpenAPI à la table, à reporter dans la v1.2 :
 * une opération qui reçoit un corps JSON validé par schéma peut répondre
 * 422 valeurs-invalides, même si sa ligne ne le cite pas.
 */
const PRECISIONS: Readonly<Record<number, readonly string[]>> = {
  2: ["valeurs-invalides"],
  19: ["valeurs-invalides"],
  58: ["valeurs-invalides"],
  61: ["valeurs-invalides"],
  63: ["valeurs-invalides"],
  64: ["valeurs-invalides"],
  71: ["valeurs-invalides"],
  72: ["valeurs-invalides"],
  79: ["valeurs-invalides"],
  84: ["valeurs-invalides"],
};

const BASE_TYPE = "https://api.avant-premiere.example/problemes/";

function operation(methode: string, chemin: string): Operation {
  const trouvee = contrat.paths[chemin]?.[methode];
  if (trouvee === undefined)
    throw new Error(`${methode.toUpperCase()} ${chemin} absent du contrat`);
  return trouvee;
}

const cle = (statut: number, slug: string): string => `${String(statut)} ${slug}`;

/** Couples (statut, slug) déclarés par une opération, d'après x-problemes. */
function erreursDeclarees(op: Operation): string[] {
  return Object.entries(op.responses)
    .filter(([statut]) => /^[45]/.test(statut))
    .flatMap(([statut, reponse]) =>
      (resoudre(contrat, reponse)["x-problemes"] ?? []).map((slug) => `${statut} ${slug}`),
    );
}

describe("conformité du contrat à la table v1.2", () => {
  it("décrit les 87 lignes de la table, dont 79 en V1", () => {
    expect(table).toHaveLength(87);
    expect(table.filter((ligne) => ligne.version === "V1")).toHaveLength(79);
    expect([...operations(contrat)]).toHaveLength(87);
  });

  it.each(table)("ligne $numero : $methode $chemin existe avec sa version", (ligne) => {
    const op = operation(ligne.methode, ligne.chemin);
    expect(op["x-version"]).toBe(ligne.version);
    expect(op["x-ligne-contrat"]).toBe(ligne.numero);
  });

  it("n'a aucune opération hors de la table", () => {
    const attendues = new Set(table.map((ligne) => `${ligne.methode} ${ligne.chemin}`));
    const horsTable = [...operations(contrat)]
      .map(([methode, chemin]) => `${methode} ${chemin}`)
      .filter((cle) => !attendues.has(cle));
    expect(horsTable).toEqual([]);
  });

  it.each(table)("ligne $numero : déclare les statuts de succès prévus", (ligne) => {
    const op = operation(ligne.methode, ligne.chemin);
    const prevus = [...ligne.succes.matchAll(/\b([23]\d{2})\b/g)].map(([, statut]) => statut);
    expect(prevus.length).toBeGreaterThan(0);
    for (const statut of prevus) expect(Object.keys(op.responses)).toContain(statut);
  });

  it.each(table)("ligne $numero : déclare chaque erreur prévue", (ligne) => {
    const declarees = erreursDeclarees(operation(ligne.methode, ligne.chemin));
    for (const { statut, slug } of ligne.erreurs) expect(declarees).toContain(cle(statut, slug));
  });

  it.each(table)("ligne $numero : n'ajoute que des erreurs génériques ou documentées", (ligne) => {
    const prevues = new Set(ligne.erreurs.map(({ statut, slug }) => cle(statut, slug)));
    const ajoutees = erreursDeclarees(operation(ligne.methode, ligne.chemin))
      .filter((declaree) => !prevues.has(declaree))
      .map((declaree) => declaree.split(" ")[1] ?? "")
      .filter((slug) => !ERREURS_GENERIQUES.has(slug));
    expect(ajoutees).toEqual(PRECISIONS[ligne.numero] ?? []);
  });

  it.each(table.filter((ligne) => ligne.succes.includes("Location")))(
    "ligne $numero : renvoie Location comme prévu",
    (ligne) => {
      const op = operation(ligne.methode, ligne.chemin);
      const avecLocation = Object.entries(op.responses).filter(
        ([statut, reponse]) => statut.startsWith("2") && reponse.headers?.Location !== undefined,
      );
      expect(avecLocation.length).toBeGreaterThan(0);
    },
  );
});

describe("catalogue des erreurs (onglet Erreurs)", () => {
  it("compte 51 types de problème", () => {
    expect(typesErreur).toHaveLength(51);
  });

  it.each(typesErreur)("$slug a sa réponse et son exemple, au bon statut", ({ slug, statut }) => {
    const reponse = Object.values(contrat.components.responses).find((r) =>
      r["x-problemes"]?.includes(slug),
    );
    expect(reponse, `réponse ${slug}`).toBeDefined();
    const exemple = Object.values(contrat.components.examples).find(
      (e) => e.value.type === (slug === "about:blank" ? slug : BASE_TYPE + slug),
    );
    expect(exemple?.value.status).toBe(statut);
  });
});

describe("règles métier (onglet Règles métier)", () => {
  it.each(lireCodesRegles())("%s est rattachée à au moins une opération", (code) => {
    const rattachees = [...operations(contrat)].filter(([, , op]) =>
      op["x-regles-metier"]?.includes(code),
    );
    expect(rattachees.length).toBeGreaterThan(0);
  });
});
