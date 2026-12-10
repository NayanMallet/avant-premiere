import { routeDuContrat } from "../http/routes-contrat.js";
import {
  cheminSondage,
  presenterCloture,
  presenterResultats,
  presenterSondage,
  presenterSondageCree,
  presenterSondageResume,
  presenterVote,
} from "../presentation/avis.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete, ParametresRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { DemandeOption, IdSon, IdSondage, IdVersion } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

type OptionDemandee = CorpsRequete<"creerSondage">["options"][number];

function optionDe(option: OptionDemandee): DemandeOption {
  return "versionId" in option
    ? { libelle: option.libelle, versionId: option.versionId as IdVersion }
    : {
        libelle: option.libelle,
        sonId: option.sonId as IdSon,
        debutMs: option.debutMs,
        finMs: option.finMs,
      };
}

/** Lignes 68 à 74 du contrat (écrans 1, 5 et 14) : sondages et votes. */
export function routesSondages(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "creerSondage", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"creerSondage">;
    const sondage = await casDUsage.creerSondage.executer(requete.identite, {
      question: corps.question,
      options: corps.options.map(optionDe),
      ...(corps.aveugle === undefined ? {} : { aveugle: corps.aveugle }),
      ...(corps.clotureLe === undefined
        ? {}
        : { clotureLe: corps.clotureLe === null ? null : new Date(corps.clotureLe) }),
      ...(corps.resultatsVisibles === undefined
        ? {}
        : { resultatsVisibles: corps.resultatsVisibles }),
    });
    return reponse
      .code(201)
      .header("location", cheminSondage(sondage.id))
      .send(presenterSondageCree(sondage));
  });

  routeDuContrat(application, contexte, "listerSondages", async (requete) => {
    const parametres = requete.query as ParametresRequete<"listerSondages">;
    const pagination = { page: parametres.page ?? 1, limit: parametres.limit ?? 20 };
    const resultat = await casDUsage.listerSondages.executer(
      requete.identite,
      parametres.statut,
      pagination,
    );
    const representation: CorpsReponse<"listerSondages", 200> = {
      elements: resultat.elements.map(presenterSondageResume),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });

  routeDuContrat(application, contexte, "lireSondage", async (requete) => {
    const { id } = requete.params as { id: IdSondage };
    return presenterSondage(await casDUsage.lireSondage.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "voter", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSondage };
    const { optionId } = requete.body as CorpsRequete<"voter">;
    const { vote, resultatsVisibles } = await casDUsage.voter.executer(
      requete.identite,
      id,
      optionId,
    );
    return reponse.code(201).send(presenterVote(vote, resultatsVisibles));
  });

  routeDuContrat(application, contexte, "changerVote", async (requete) => {
    const { id } = requete.params as { id: IdSondage };
    const { optionId } = requete.body as CorpsRequete<"changerVote">;
    const { vote, resultatsVisibles } = await casDUsage.changerVote.executer(
      requete.identite,
      id,
      optionId,
    );
    return presenterVote(vote, resultatsVisibles);
  });

  routeDuContrat(application, contexte, "lireResultats", async (requete) => {
    const { id } = requete.params as { id: IdSondage };
    return presenterResultats(await casDUsage.lireResultats.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "cloreSondage", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSondage };
    const cloture = await casDUsage.cloreSondage.executer(requete.identite, id);
    return reponse.code(201).send(presenterCloture(cloture));
  });
}
