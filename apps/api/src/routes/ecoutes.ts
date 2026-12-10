import { routeDuContrat } from "../http/routes-contrat.js";
import { cheminEcoute, presenterEcoute } from "../presentation/partages.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdEcoute, IdSon, IdVersion } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

/** Lignes 61 à 64 du contrat (écrans 1 et 5) : le lecteur. */
export function routesEcoutes(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "ouvrirEcoute", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"ouvrirEcoute">;
    const vue = await casDUsage.ouvrirEcoute.executer(requete.identite, {
      sonId: corps.sonId as IdSon,
      jetonPartage: corps.jetonPartage,
      ...(corps.versionId === undefined ? {} : { versionId: corps.versionId as IdVersion }),
    });
    return reponse
      .code(201)
      .header("location", cheminEcoute(vue.ecoute.id))
      .send(presenterEcoute(vue));
  });

  routeDuContrat(application, contexte, "lireEcoute", async (requete) => {
    const { id } = requete.params as { id: IdEcoute };
    return presenterEcoute(await casDUsage.lireEcoute.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "changerVersionEcoute", async (requete) => {
    const { id } = requete.params as { id: IdEcoute };
    const corps = requete.body as CorpsRequete<"changerVersionEcoute">;
    return presenterEcoute(
      await casDUsage.changerVersionEcoute.executer(requete.identite, id, {
        versionId: corps.versionId as IdVersion,
        positionMs: corps.positionMs,
      }),
    );
  });

  routeDuContrat(application, contexte, "enregistrerSegment", async (requete, reponse) => {
    const { id, numero } = requete.params as { id: IdEcoute; numero: number };
    const corps = requete.body as CorpsRequete<"enregistrerSegment">;
    const { resultat, segment } = await casDUsage.enregistrerSegment.executer(
      requete.identite,
      id,
      numero,
      { ...corps, versionId: corps.versionId as IdVersion },
    );
    if (resultat === "identique") return reponse.code(204).send();
    const representation: CorpsReponse<"enregistrerSegment", 201> = {
      ecouteId: segment.ecouteId,
      numero: segment.numero,
      recuLe: segment.recuLe.toISOString(),
    };
    return reponse.code(201).send(representation);
  });
}
