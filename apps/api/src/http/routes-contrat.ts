import type { IdOperation } from "../contrat/types.js";
import type { ContexteRoutes } from "../routes/contexte.js";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

declare module "fastify" {
  interface FastifyContextConfig {
    /** L'operationId du contrat que sert la route (limites de débit, journaux). */
    operationId?: IdOperation;
  }
}

export type Gestionnaire = (requete: FastifyRequest, reponse: FastifyReply) => Promise<unknown>;

/** Méthodes déclarées par chemin : sert à répondre 405 avec l'en-tête Allow. */
export type RegistreMethodes = Map<string, Set<string>>;

/**
 * Déclare une route à partir de son operationId : méthode, chemin, validation
 * du corps et des paramètres, sérialisation des réponses 2xx. La sérialisation
 * par schéma retire tout champ non déclaré (pas de fuite de propriété, API3).
 */
export function routeDuContrat(
  application: FastifyInstance,
  contexte: ContexteRoutes,
  operationId: IdOperation,
  gestionnaire: Gestionnaire,
): void {
  const operation = contexte.contrat.get(operationId);
  if (operation === undefined) throw new Error(`Opération absente du contrat : ${operationId}`);
  if (operation.version !== "V1") throw new Error(`Opération ${operationId} hors V1 : non routée.`);

  const limite = contexte.limitesRenforcees[operationId];
  application.route({
    method: operation.methode.toUpperCase(),
    url: operation.chemin,
    schema: {
      ...(operation.corps === undefined ? {} : { body: operation.corps }),
      ...(operation.parametres === undefined ? {} : { params: operation.parametres }),
      response: operation.reponses,
    },
    config: {
      operationId,
      ...(limite === undefined
        ? {}
        : { rateLimit: { max: limite.max, timeWindow: limite.fenetreMs } }),
    },
    handler: gestionnaire,
  });

  const methodes = contexte.registre.get(operation.chemin) ?? new Set<string>();
  methodes.add(operation.methode.toUpperCase());
  contexte.registre.set(operation.chemin, methodes);
}

/** Le chemin du contrat qui correspond à une URL, s'il y en a un. */
export function cheminConnu(registre: RegistreMethodes, url: string): string | undefined {
  const segments = url.split("?")[0]?.split("/") ?? [];
  return [...registre.keys()].find((chemin) => {
    const modele = chemin.split("/");
    return (
      modele.length === segments.length &&
      modele.every((segment, index) => segment.startsWith(":") || segment === segments[index])
    );
  });
}
