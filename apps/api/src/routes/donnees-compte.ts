import { routeDuContrat } from "../http/routes-contrat.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete, ParametresChemin } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdExport, VueExport } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

const cheminExport = (id: IdExport): string => `/v1/exports/${id}`;

function presenterExport(vue: VueExport): CorpsReponse<"lireExport", 200> {
  return {
    id: vue.id,
    statut: vue.statut,
    ...(vue.url === null ? {} : { url: vue.url }),
    ...(vue.expireLe === null ? {} : { expireLe: vue.expireLe.toISOString() }),
    liens: { self: { href: cheminExport(vue.id) } },
  };
}

/** Lignes 17 à 20 (R17) : export et suppression des données du compte (écran 12). */
export function routesDonneesCompte(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "demanderExport", async (requete, reponse) => {
    const vue = await casDUsage.demanderExport.executer(requete.identite);
    return reponse.code(202).header("location", cheminExport(vue.id)).send(presenterExport(vue));
  });

  routeDuContrat(application, contexte, "lireExport", async (requete) => {
    const { id } = requete.params as ParametresChemin<"lireExport">;
    return presenterExport(await casDUsage.lireExport.executer(requete.identite, id as IdExport));
  });

  routeDuContrat(application, contexte, "demanderSuppressionCompte", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"demanderSuppressionCompte">;
    const { demandeeLe, effectiveLe } = await casDUsage.demanderSuppressionCompte.executer(
      requete.identite,
      corps,
    );
    const representation: CorpsReponse<"demanderSuppressionCompte", 202> = {
      demandeeLe: demandeeLe.toISOString(),
      effectiveLe: effectiveLe.toISOString(),
    };
    return reponse.code(202).send(representation);
  });

  routeDuContrat(application, contexte, "annulerSuppressionCompte", async (requete, reponse) => {
    await casDUsage.annulerSuppressionCompte.executer(requete.identite);
    return reponse.code(204).send();
  });
}
