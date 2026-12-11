import { createHash } from "node:crypto";

import { routeDuContrat } from "../http/routes-contrat.js";
import { presenterComparaison, presenterStatistiquesSon } from "../presentation/projets.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { ParametresRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdSon, IdVersion, Periode } from "@avant-premiere/core";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

/** `?depuis` et `?jusqu_a` (dates ISO 8601, déjà validées par le contrat). */
export function periodeDe(parametres: {
  readonly depuis?: string;
  readonly jusqu_a?: string;
}): Periode {
  return {
    depuis: parametres.depuis === undefined ? null : new Date(parametres.depuis),
    jusqua: parametres.jusqu_a === undefined ? null : new Date(parametres.jusqu_a),
  };
}

/**
 * Les statistiques sont privées et changent souvent : une minute de cache
 * dans le navigateur, et une empreinte pour les requêtes conditionnelles.
 * Un If-None-Match qui correspond encore reçoit 304 sans corps (écart M9a) :
 * le calcul a eu lieu, mais la page n'a rien à retélécharger ni à redessiner.
 */
export function statistiquesEnCache<T>(
  requete: FastifyRequest,
  reponse: FastifyReply,
  corps: T,
): T | FastifyReply {
  const empreinte = createHash("sha256").update(JSON.stringify(corps)).digest("base64url");
  const etag = `"${empreinte.slice(0, 27)}"`;
  void reponse.header("cache-control", "private, max-age=60");
  void reponse.header("etag", etag);
  const attendus = (requete.headers["if-none-match"] ?? "").split(",").map((v) => v.trim());
  if (attendus.includes(etag) || attendus.includes(`W/${etag}`)) {
    return reponse.code(304).send();
  }
  return corps;
}

/** Lignes 75 et 76 du contrat (écrans 3 et 9). */
export function routesStatistiques(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "lireStatistiquesSon", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSon };
    const parametres = requete.query as ParametresRequete<"lireStatistiquesSon">;
    const stats = await casDUsage.lireStatistiquesSon.executer(requete.identite, id, {
      ...periodeDe(parametres),
      versionId: (parametres.version_id ?? null) as IdVersion | null,
    });
    return statistiquesEnCache(requete, reponse, presenterStatistiquesSon(stats));
  });

  routeDuContrat(application, contexte, "comparerVersions", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSon };
    const { versions } = requete.query as ParametresRequete<"comparerVersions">;
    const comparees = await casDUsage.comparerVersions.executer(
      requete.identite,
      id,
      (versions ?? null) as readonly IdVersion[] | null,
    );
    return statistiquesEnCache(requete, reponse, presenterComparaison(id, comparees));
  });
}
