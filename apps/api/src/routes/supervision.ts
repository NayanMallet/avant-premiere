import { ErreurHttp } from "../http/problemes.js";
import { routeDuContrat } from "../http/routes-contrat.js";

import type { Sondes } from "../cas-d-usage.js";
import type { CorpsReponse } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { FastifyInstance } from "fastify";

/** Lignes 77 et 78 du contrat : vivacité et disponibilité. */
export function routesSupervision(
  application: FastifyInstance,
  sondes: Sondes,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "lireSante", () => {
    const corps: CorpsReponse<"lireSante", 200> = { statut: "ok" };
    return Promise.resolve(corps);
  });

  routeDuContrat(application, contexte, "lireDisponibilite", async () => {
    const [base, stockage, taches] = await Promise.all([
      sondes.base(),
      sondes.stockage(),
      sondes.taches(),
    ]);
    const enPanne = Object.entries({ base, stockage, taches })
      .filter(([, joignable]) => !joignable)
      .map(([nom]) => nom);
    if (enPanne.length > 0) {
      throw new ErreurHttp(
        "service-indisponible",
        `Dépendance(s) injoignable(s) : ${enPanne.join(", ")}.`,
      );
    }
    const corps: CorpsReponse<"lireDisponibilite", 200> = {
      statut: "ok",
      dependances: { base: "ok", stockage: "ok", taches: "ok" },
    };
    return corps;
  });
}
