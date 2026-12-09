import { readFileSync } from "node:fs";

import { parse } from "yaml";

export interface Reponse {
  readonly description?: string;
  readonly headers?: Record<string, unknown>;
  readonly content?: Record<string, unknown>;
  readonly "x-problemes"?: readonly string[];
  readonly $ref?: string;
}

export interface Operation {
  readonly operationId: string;
  readonly responses: Record<string, Reponse>;
  readonly "x-version": "V1" | "V2";
  readonly "x-ligne-contrat": number;
  readonly "x-regles-metier"?: readonly string[];
}

export interface Contrat {
  readonly paths: Record<string, Record<string, Operation | undefined>>;
  readonly components: {
    readonly responses: Record<string, Reponse>;
    readonly examples: Record<
      string,
      { readonly value: { readonly type: string; readonly status: number } }
    >;
  };
}

export const METHODES = ["get", "put", "post", "patch", "delete"] as const;

/** Le contrat assemblé (openapi.yaml), tel que le servent la documentation et l'API. */
export function lireContrat(): Contrat {
  return parse(readFileSync(new URL("../openapi.yaml", import.meta.url), "utf8")) as Contrat;
}

export function* operations(contrat: Contrat): Generator<[string, string, Operation]> {
  for (const [chemin, item] of Object.entries(contrat.paths)) {
    for (const methode of METHODES) {
      const operation = item[methode];
      if (operation !== undefined) yield [methode, chemin, operation];
    }
  }
}

/** Suit un $ref local vers components.responses. */
export function resoudre(contrat: Contrat, reponse: Reponse): Reponse {
  const nom = reponse.$ref?.replace("#/components/responses/", "");
  if (nom === undefined) return reponse;
  const cible = contrat.components.responses[nom];
  if (cible === undefined) throw new Error(`Référence introuvable : ${reponse.$ref ?? ""}`);
  return cible;
}
