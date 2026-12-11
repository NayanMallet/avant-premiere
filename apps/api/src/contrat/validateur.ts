import { Ajv2020 } from "ajv/dist/2020.js";
import formatsAjv from "ajv-formats";

import type { SchemaJson } from "./contrat.js";
import type { ValidateFunction } from "ajv";
import type { FastifySchemaCompiler, FastifySchemaValidationError } from "fastify";

const ENTIER_32_MAX = 2_147_483_647;

function creerAjv(requete: boolean): Ajv2020 {
  const ajv = new Ajv2020({
    // Toutes les erreurs d'un coup : le front les place sur chaque champ.
    allErrors: true,
    // Un champ inconnu est refusé (422), pas retiré en silence : pas d'affectation de masse (API3).
    removeAdditional: false,
    // Pas de conversion implicite dans un corps JSON : "true" n'est pas un booléen.
    // Une URL ne porte que du texte : `?page=2` ou `/segments/2` deviennent l'entier 2, et
    // `?limit` absent vaut 20.
    coerceTypes: requete,
    useDefaults: requete,
    // Les schémas du contrat portent des annotations OpenAPI que JSON Schema ignore.
    strict: false,
  });
  formatsAjv.default(ajv);
  // Formats OpenAPI, que JSON Schema ne connaît pas.
  ajv.addFormat("int32", {
    type: "number",
    validate: (nombre: number) => Number.isInteger(nombre) && Math.abs(nombre) <= ENTIER_32_MAX,
  });
  ajv.addFormat("int64", {
    type: "number",
    validate: (nombre: number) => Number.isSafeInteger(nombre),
  });
  ajv.addFormat("binary", true);
  return ajv;
}

/** Le premier texte qui porte U+0000, par son chemin RFC 6901 (format d'Ajv). */
function cheminDuCaractereNul(valeur: unknown, chemin = ""): string | undefined {
  if (typeof valeur === "string") return valeur.includes("\0") ? chemin : undefined;
  if (typeof valeur !== "object" || valeur === null) return undefined;
  for (const [cle, element] of Object.entries(valeur)) {
    const echappee = cle.replaceAll("~", "~0").replaceAll("/", "~1");
    if (cle.includes("\0")) return `${chemin}/${echappee}`;
    const trouve = cheminDuCaractereNul(element, `${chemin}/${echappee}`);
    if (trouve !== undefined) return trouve;
  }
  return undefined;
}

/**
 * PostgreSQL refuse U+0000 dans un texte : le contrat l'autorise, mais l'API le
 * refuse d'un 422 sur le champ plutôt que d'échouer en 500 (trouvé par le fuzzing, M7).
 */
function sansCaractereNul(
  valider: ValidateFunction,
): (donnees: unknown) => { error?: FastifySchemaValidationError[] } {
  return (donnees) => {
    const chemin = cheminDuCaractereNul(donnees);
    if (chemin === undefined) {
      // Ajv peut convertir les valeurs d'une URL et remplir les défauts : on les garde.
      return valider(donnees)
        ? {}
        : { error: (valider.errors ?? []) as FastifySchemaValidationError[] };
    }
    return {
      error: [
        {
          keyword: "caractereNul",
          instancePath: chemin,
          schemaPath: "#",
          params: {},
          message: "caractère nul refusé",
        },
      ],
    };
  };
}

/**
 * Compilateur de validation de Fastify : Ajv en JSON Schema 2020-12, le
 * dialecte d'OpenAPI 3.1. Les schémas viennent tous du contrat.
 */
export function compilateurValidation(): FastifySchemaCompiler<SchemaJson> {
  const corps = creerAjv(false);
  const requete = creerAjv(true);
  return ({ schema, httpPart }) =>
    sansCaractereNul(
      (httpPart === "querystring" || httpPart === "params" ? requete : corps).compile(schema),
    );
}
