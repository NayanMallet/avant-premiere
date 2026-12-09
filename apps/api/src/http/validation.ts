import type { ErreurDeChamp } from "@avant-premiere/core";
import type { FastifySchemaValidationError } from "fastify";

type ErreurAjv = FastifySchemaValidationError & {
  readonly params: Readonly<Record<string, unknown>>;
};

function texte(valeur: unknown): string {
  if (Array.isArray(valeur)) return valeur.map((element) => texte(element)).join(", ");
  return typeof valeur === "string" || typeof valeur === "number" ? String(valeur) : "";
}

type Parametres = Readonly<Record<string, unknown>>;

/** Les messages français des erreurs Ajv, proches de ce que la maquette affiche. */
const MESSAGES: Readonly<Record<string, (params: Parametres) => string>> = {
  required: () => "Ce champ est obligatoire.",
  additionalProperties: () => "Ce champ n'est pas prévu par le contrat.",
  minProperties: () => "Indique au moins un champ à modifier.",
  type: (params) => `Type attendu : ${texte(params.type)}.`,
  minLength: (params) => `${texte(params.limit)} caractère(s) au moins.`,
  maxLength: (params) => `${texte(params.limit)} caractères au plus.`,
  enum: (params) => `Valeur attendue : ${texte(params.allowedValues)}.`,
  const: (params) => `Valeur attendue : ${texte(params.allowedValue)}.`,
  format: (params) =>
    params.format === "email"
      ? "Adresse invalide, par exemple prenom@exemple.fr."
      : `Format attendu : ${texte(params.format)}.`,
};

function message(erreur: ErreurAjv): string {
  return MESSAGES[erreur.keyword]?.(erreur.params) ?? "Valeur invalide.";
}

/** Le champ visé : pour « obligatoire » ou « non prévu », Ajv désigne le parent. */
function pointeur(erreur: ErreurAjv): string {
  const champ = erreur.params.missingProperty ?? erreur.params.additionalProperty;
  const base = erreur.instancePath;
  if (typeof champ !== "string") return base === "" ? "/" : base;
  return `${base}/${champ.replaceAll("~", "~0").replaceAll("/", "~1")}`;
}

/** Une erreur par champ (RFC 6901), sans doublon : la première raison suffit. */
export function traduireErreursValidation(
  erreurs: readonly FastifySchemaValidationError[],
): readonly ErreurDeChamp[] {
  const parChamp = new Map<string, string>();
  for (const erreur of erreurs as readonly ErreurAjv[]) {
    const cle = pointeur(erreur);
    if (!parChamp.has(cle)) parChamp.set(cle, message(erreur));
  }
  return [...parChamp].map(([cle, detail]) => ({ pointeur: cle, detail }));
}
