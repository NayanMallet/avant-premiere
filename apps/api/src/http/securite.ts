import { ErreurHttp } from "./problemes.js";

import type { FastifyInstance, FastifyRequest } from "fastify";

const METHODES_QUI_MODIFIENT = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const TYPES_ACCEPTES = ["application/json", "application/problem+json", "application/*", "*/*"];

/** Vrai si l'en-tête Accept admet du JSON (ou s'il est absent). */
export function accepteJson(entete: string | undefined): boolean {
  if (entete === undefined || entete.trim() === "") return true;
  return entete
    .split(",")
    .map((type) => type.split(";")[0]?.trim().toLowerCase() ?? "")
    .some((type) => TYPES_ACCEPTES.includes(type));
}

function refusAEntree(
  requete: FastifyRequest,
  originesAutorisees: readonly string[],
): ErreurHttp | undefined {
  if (!accepteJson(requete.headers.accept)) {
    return new ErreurHttp("format-non-acceptable", "Cette API ne répond qu'en application/json.");
  }
  const origine = requete.headers.origin;
  const modifie = METHODES_QUI_MODIFIENT.has(requete.method);
  if (modifie && origine !== undefined && !originesAutorisees.includes(origine)) {
    return new ErreurHttp(
      "acces-refuse",
      "Cette origine n'est pas autorisée à modifier des données.",
    );
  }
  return undefined;
}

/**
 * Protections communes à toutes les routes :
 * - 406 si le client n'accepte pas de JSON ;
 * - CSRF : une requête qui modifie et vient d'une origine hors liste blanche est
 *   refusée. Sans en-tête Origin, ce n'est pas un navigateur : ses cookies ne
 *   partent pas seuls, il n'y a pas de CSRF possible.
 * - 415 si un corps est attendu sans être annoncé en application/json.
 */
export function enregistrerGardes(
  application: FastifyInstance,
  originesAutorisees: readonly string[],
): void {
  application.addHook("onRequest", (requete: FastifyRequest, _reponse, termine) => {
    termine(refusAEntree(requete, originesAutorisees));
  });

  application.addHook("preValidation", (requete: FastifyRequest, _reponse, termine) => {
    const corpsAttendu = requete.routeOptions.schema?.body !== undefined;
    const sansType = requete.headers["content-type"] === undefined;
    termine(
      corpsAttendu && sansType
        ? new ErreurHttp("format-non-supporte", "Envoie le corps en application/json.")
        : undefined,
    );
  });
}
