import { routeDuContrat } from "../http/routes-contrat.js";
import {
  cheminCommentaire,
  presenterCommentaire,
  presenterCommentaires,
} from "../presentation/avis.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsRequete, ParametresRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdCommentaire, IdSon, IdVersion } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

/** Lignes 65 à 67 du contrat (écrans 1 et 3) : commentaires horodatés. */
export function routesCommentaires(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "commenterSon", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSon };
    const corps = requete.body as CorpsRequete<"commenterSon">;
    const commentaire = await casDUsage.commenterSon.executer(requete.identite, id, {
      positionMs: corps.positionMs,
      versionId: corps.versionId as IdVersion,
      texte: corps.texte,
    });
    return reponse
      .code(201)
      .header("location", cheminCommentaire(commentaire.id))
      .send(presenterCommentaire(commentaire));
  });

  routeDuContrat(application, contexte, "listerCommentaires", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    const parametres = requete.query as ParametresRequete<"listerCommentaires">;
    const filtres = {
      ...(parametres.version_id === undefined ? {} : { version_id: parametres.version_id }),
      ...(parametres.depuis_ms === undefined ? {} : { depuis_ms: parametres.depuis_ms }),
      ...(parametres.jusqu_a_ms === undefined ? {} : { jusqu_a_ms: parametres.jusqu_a_ms }),
      limit: parametres.limit ?? 50,
    };
    const liste = await casDUsage.listerCommentaires.executer(requete.identite, id, {
      ...(filtres.version_id === undefined ? {} : { versionId: filtres.version_id as IdVersion }),
      ...(filtres.depuis_ms === undefined ? {} : { depuisMs: filtres.depuis_ms }),
      ...(filtres.jusqu_a_ms === undefined ? {} : { jusquAMs: filtres.jusqu_a_ms }),
      ...(parametres.apres === undefined ? {} : { apres: parametres.apres }),
      limit: filtres.limit,
    });
    return presenterCommentaires(id, liste, filtres);
  });

  routeDuContrat(application, contexte, "supprimerCommentaire", async (requete, reponse) => {
    const { id } = requete.params as { id: IdCommentaire };
    await casDUsage.supprimerCommentaire.executer(requete.identite, id);
    return reponse.code(204).send();
  });
}
