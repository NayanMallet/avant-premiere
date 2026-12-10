import { Ajv2020 } from "ajv/dist/2020.js";
import formatsAjv from "ajv-formats";

import type { SchemaJson } from "./contrat.js";
import type { FastifySchemaCompiler } from "fastify";

const ENTIER_32_MAX = 2_147_483_647;

function creerAjv(): Ajv2020 {
  const ajv = new Ajv2020({
    // Toutes les erreurs d'un coup : le front les place sur chaque champ.
    allErrors: true,
    // Un champ inconnu est refusé (422), pas retiré en silence : pas d'affectation de masse (API3).
    removeAdditional: false,
    // Pas de conversion implicite : "true" n'est pas un booléen.
    coerceTypes: false,
    useDefaults: false,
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

/**
 * Compilateur de validation de Fastify : Ajv en JSON Schema 2020-12, le
 * dialecte d'OpenAPI 3.1. Les schémas viennent tous du contrat.
 */
export function compilateurValidation(): FastifySchemaCompiler<SchemaJson> {
  const ajv = creerAjv();
  return ({ schema }) => ajv.compile(schema);
}
