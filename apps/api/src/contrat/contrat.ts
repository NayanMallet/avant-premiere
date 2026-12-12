import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { parse } from "yaml";

/** Un schéma JSON du contrat, sans $ref : prêt pour Ajv et fast-json-stringify. */
export type SchemaJson = Readonly<Record<string, unknown>>;

export interface SchemasOperation {
  readonly methode: "get" | "post" | "put" | "patch" | "delete";
  /** Chemin au format Fastify (`/sessions/liens/:jeton`), sans le préfixe /v1. */
  readonly chemin: string;
  readonly corps?: SchemaJson;
  readonly parametres?: SchemaJson;
  /** Paramètres de requête (`?page`, `?tri`…) : un paramètre inconnu est refusé (422). */
  readonly requete?: SchemaJson;
  /** En-têtes décrits par le contrat (`If-None-Match`…), noms en minuscules ; les autres passent. */
  readonly entetes?: SchemaJson;
  /** Paramètres de requête en liste `a,b` (style form, explode false), à découper avant validation. */
  readonly listesRequete: readonly string[];
  /** Schéma du corps de chaque réponse 2xx qui en a un. */
  readonly reponses: Readonly<Record<string, SchemaJson>>;
  readonly version: "V1" | "V2";
}

interface Parametre {
  readonly name: string;
  readonly in: string;
  readonly required?: boolean;
  readonly explode?: boolean;
  readonly schema: SchemaJson;
}

function listesRequete(parametres: readonly Parametre[] | undefined): readonly string[] {
  return (parametres ?? [])
    .filter((p) => p.in === "query" && p.schema.type === "array" && p.explode === false)
    .map((p) => p.name);
}

interface Operation {
  readonly operationId: string;
  readonly "x-version": "V1" | "V2";
  readonly parameters?: readonly Parametre[];
  readonly requestBody?: { readonly content: Record<string, { readonly schema: SchemaJson }> };
  readonly responses: Record<
    string,
    { readonly content?: Record<string, { readonly schema: SchemaJson }> }
  >;
}

export type Document = Readonly<Record<string, unknown>> & {
  readonly paths: Record<string, Record<string, unknown>>;
};

const METHODES = ["get", "post", "put", "patch", "delete"] as const;
/** Mots-clés OpenAPI qui ne sont pas du JSON Schema : retirés avant compilation. */
const ANNOTATIONS_OPENAPI = new Set(["example", "discriminator", "xml", "externalDocs"]);

function suivre(document: Document, reference: string): unknown {
  return reference
    .replace(/^#\//u, "")
    .split("/")
    .map((segment) => segment.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce<unknown>((noeud, segment) => (noeud as Record<string, unknown>)[segment], document);
}

/** Remplace chaque $ref interne par sa cible (le contrat assemblé n'a pas de cycle). */
export function dereferencer(document: Document, noeud: unknown): unknown {
  if (Array.isArray(noeud)) return noeud.map((element) => dereferencer(document, element));
  if (typeof noeud !== "object" || noeud === null) return noeud;
  const objet = noeud as Record<string, unknown>;
  if (typeof objet.$ref === "string") return dereferencer(document, suivre(document, objet.$ref));
  return Object.fromEntries(
    Object.entries(objet)
      .filter(([cle]) => !cle.startsWith("x-") && !ANNOTATIONS_OPENAPI.has(cle))
      .map(([cle, valeur]) => [cle, dereferencer(document, valeur)]),
  );
}

function schemaParametres(parametres: readonly Parametre[] | undefined): SchemaJson | undefined {
  const chemin = (parametres ?? []).filter((parametre) => parametre.in === "path");
  if (chemin.length === 0) return undefined;
  return {
    type: "object",
    required: chemin.map((parametre) => parametre.name),
    properties: Object.fromEntries(chemin.map((parametre) => [parametre.name, parametre.schema])),
  };
}

function schemaRequete(parametres: readonly Parametre[] | undefined): SchemaJson | undefined {
  const requete = (parametres ?? []).filter((parametre) => parametre.in === "query");
  if (requete.length === 0) return undefined;
  return {
    type: "object",
    required: requete.filter((parametre) => parametre.required === true).map((p) => p.name),
    properties: Object.fromEntries(requete.map((parametre) => [parametre.name, parametre.schema])),
    additionalProperties: false,
  };
}

function schemaEntetes(parametres: readonly Parametre[] | undefined): SchemaJson | undefined {
  const entetes = (parametres ?? []).filter((parametre) => parametre.in === "header");
  if (entetes.length === 0) return undefined;
  return {
    type: "object",
    required: entetes.filter((p) => p.required === true).map((p) => p.name.toLowerCase()),
    properties: Object.fromEntries(entetes.map((p) => [p.name.toLowerCase(), p.schema])),
  };
}

function schemasReponses(operation: Operation): Record<string, SchemaJson> {
  return Object.fromEntries(
    Object.entries(operation.responses)
      .filter(([statut]) => statut.startsWith("2"))
      .flatMap(([statut, reponse]) => {
        const schema = reponse.content?.["application/json"]?.schema;
        return schema === undefined ? [] : [[statut, schema]];
      }),
  );
}

/** Le contrat assemblé, tel que le publie packages/contract. */
export function lireDocument(
  fichier = fileURLToPath(import.meta.resolve("@avant-premiere/contract/openapi.yaml")),
): Document {
  return parse(readFileSync(fichier, "utf8")) as Document;
}

/**
 * Le contrat assemblé (packages/contract/openapi.yaml), indexé par operationId.
 * C'est de lui que l'API tire la validation des requêtes et la sérialisation
 * des réponses : aucun schéma n'est réécrit à la main (ADR 0003).
 */
export function chargerContrat(
  document: Document = lireDocument(),
): ReadonlyMap<string, SchemasOperation> {
  const operations = new Map<string, SchemasOperation>();
  for (const [chemin, item] of Object.entries(document.paths)) {
    const parametresCommuns = (dereferencer(document, item.parameters) ??
      []) as readonly Parametre[];
    for (const methode of METHODES) {
      if (item[methode] === undefined) continue;
      const brute = item[methode] as Operation;
      const operation = dereferencer(document, brute) as Operation;
      operations.set(operation.operationId, {
        methode,
        chemin: chemin.replaceAll(/\{([^}]+)\}/gu, ":$1"),
        ...definiSi("corps", operation.requestBody?.content["application/json"]?.schema),
        ...definiSi(
          "parametres",
          schemaParametres([...parametresCommuns, ...(operation.parameters ?? [])]),
        ),
        ...definiSi("requete", schemaRequete(operation.parameters)),
        ...definiSi("entetes", schemaEntetes(operation.parameters)),
        listesRequete: listesRequete(operation.parameters),
        reponses: schemasReponses(operation),
        version: brute["x-version"],
      });
    }
  }
  return operations;
}

/** `{ cle: valeur }` si la valeur existe, `{}` sinon (exactOptionalPropertyTypes). */
function definiSi<K extends string, V>(cle: K, valeur: V | undefined): Partial<Record<K, V>> {
  return valeur === undefined ? {} : ({ [cle]: valeur } as Record<K, V>);
}
