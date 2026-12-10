import type { operations } from "@avant-premiere/contract";

/** Les operationId du contrat. */
export type IdOperation = keyof operations;

/** Corps JSON attendu par une opération, tel que le génère openapi-typescript. */
export type CorpsRequete<Op extends IdOperation> = operations[Op] extends {
  requestBody: { content: { "application/json": infer Corps } };
}
  ? Corps
  : never;

/** Corps JSON d'une réponse d'une opération pour un statut donné. */
export type CorpsReponse<Op extends IdOperation, Statut extends number> = operations[Op] extends {
  responses: Record<Statut, { content: { "application/json": infer Corps } }>;
}
  ? Corps
  : never;

/** Paramètres de chemin d'une opération. */
export type ParametresChemin<Op extends IdOperation> = operations[Op] extends {
  parameters: { path: infer Parametres };
}
  ? Parametres
  : never;

/** Paramètres de requête d'une opération (`?page`, `?tri`…). */
export type ParametresRequete<Op extends IdOperation> = operations[Op] extends {
  parameters: { query?: infer Parametres };
}
  ? NonNullable<Parametres>
  : never;
