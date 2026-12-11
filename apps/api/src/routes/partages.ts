import { routeDuContrat } from "../http/routes-contrat.js";
import {
  cheminPartage,
  presenterDemande,
  presenterPartage,
  presenterPartageOuvert,
  presenterPartageResume,
} from "../presentation/partages.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete, ParametresRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdSondage } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

function page(requete: { page?: number; limit?: number }): { page: number; limit: number } {
  return { page: requete.page ?? 1, limit: requete.limit ?? 20 };
}

/** Lignes 55 à 60 du contrat (écrans 1, 2, 4 et 13). */
export function routesPartages(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "creerPartage", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"creerPartage">;
    const vue = await casDUsage.creerPartage.executer(requete.identite, {
      cible: corps.cible,
      ...(corps.expireLe === undefined
        ? {}
        : { expireLe: corps.expireLe === null ? null : new Date(corps.expireLe) }),
      ...(corps.ecoutesMax === undefined ? {} : { ecoutesMax: corps.ecoutesMax }),
      ...(corps.commentairesAutorises === undefined
        ? {}
        : { commentairesAutorises: corps.commentairesAutorises }),
      ...(corps.anonymatAutorise === undefined ? {} : { anonymatAutorise: corps.anonymatAutorise }),
      ...(corps.aveugle === undefined ? {} : { aveugle: corps.aveugle }),
      ...(corps.sondageId === undefined ? {} : { sondageId: corps.sondageId as IdSondage | null }),
    });
    return reponse
      .code(201)
      .header("location", cheminPartage(vue.jeton))
      .send(presenterPartage(vue));
  });

  routeDuContrat(application, contexte, "listerPartages", async (requete) => {
    const parametres = requete.query as ParametresRequete<"listerPartages">;
    const pagination = page(parametres);
    const resultat = await casDUsage.listerPartages.executer(
      requete.identite,
      {
        ...(parametres.cible_type === undefined ? {} : { cibleType: parametres.cible_type }),
        ...(parametres.cible_id === undefined ? {} : { cibleId: parametres.cible_id }),
        ...(parametres.actif === undefined ? {} : { actif: parametres.actif }),
      },
      pagination,
    );
    const representation: CorpsReponse<"listerPartages", 200> = {
      elements: resultat.elements.map(presenterPartageResume),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });

  routeDuContrat(application, contexte, "ouvrirPartage", async (requete, reponse) => {
    const { jeton } = requete.params as { jeton: string };
    const vue = await casDUsage.ouvrirPartage.executer(jeton);
    const suivi = await casDUsage.lireSuiviDuPartage.executer(jeton, requete.identite);
    // La réponse dépend du cookie : aucun cache partagé ne doit la servir à quelqu'un d'autre.
    if (suivi !== null) void reponse.header("cache-control", "private, no-store");
    return presenterPartageOuvert(vue, suivi);
  });

  routeDuContrat(application, contexte, "revoquerPartage", async (requete, reponse) => {
    const { jeton } = requete.params as { jeton: string };
    const { motif } = requete.body as CorpsRequete<"revoquerPartage">;
    const revocation = await casDUsage.revoquerPartage.executer(requete.identite, jeton, motif);
    const representation: CorpsReponse<"revoquerPartage", 201> = {
      jeton: revocation.jeton,
      revoqueLe: revocation.revoqueLe.toISOString(),
      motif: revocation.motif,
    };
    return reponse.code(201).send(representation);
  });

  routeDuContrat(application, contexte, "supprimerPartage", async (requete, reponse) => {
    const { jeton } = requete.params as { jeton: string };
    await casDUsage.supprimerPartage.executer(requete.identite, jeton);
    return reponse.code(204).send();
  });

  routesDemandesLien(application, casDUsage, contexte);
}

/** Lignes 59 et 60 : demander un nouveau lien, puis l'artiste les relit (écran 13). */
function routesDemandesLien(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "demanderNouveauLien", async (requete, reponse) => {
    const { jeton } = requete.params as { jeton: string };
    const corps = requete.body as CorpsRequete<"demanderNouveauLien">;
    await casDUsage.demanderNouveauLien.executer(jeton, corps);
    return reponse.code(202).send();
  });

  routeDuContrat(application, contexte, "listerDemandesLien", async (requete) => {
    const { jeton } = requete.params as { jeton: string };
    const pagination = page(requete.query as ParametresRequete<"listerDemandesLien">);
    const resultat = await casDUsage.listerDemandesLien.executer(
      requete.identite,
      jeton,
      pagination,
    );
    const representation: CorpsReponse<"listerDemandesLien", 200> = {
      elements: resultat.elements.map(presenterDemande),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });
}
