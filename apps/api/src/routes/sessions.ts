import { COOKIE_SESSION, OPTIONS_EFFACEMENT, optionsCookieSession } from "../http/cookies.js";
import { routeDuContrat } from "../http/routes-contrat.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete, ParametresChemin } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { SessionOuverte } from "@avant-premiere/core";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

function repondreSession(reponse: FastifyReply, ouverte: SessionOuverte): FastifyReply {
  const corps: CorpsReponse<"ouvrirSession", 201> = {
    compte: { id: ouverte.compte.id, prenom: ouverte.compte.prenom, role: ouverte.compte.role },
    expireLe: ouverte.session.expireLe.toISOString(),
  };
  return reponse
    .code(201)
    .setCookie(COOKIE_SESSION, ouverte.jeton, optionsCookieSession(ouverte.session.expireLe))
    .send(corps);
}

function jetonSessionActuel(requete: FastifyRequest): { jetonSessionActuel?: string } {
  const jeton = requete.cookies[COOKIE_SESSION];
  return jeton === undefined ? {} : { jetonSessionActuel: jeton };
}

/** Lignes 2 à 5 du contrat. */
export function routesSessions(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "ouvrirSession", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"ouvrirSession">;
    const ouverte = await casDUsage.ouvrirSession.executer({
      ...corps,
      ...jetonSessionActuel(requete),
    });
    return repondreSession(reponse, ouverte);
  });

  routeDuContrat(application, contexte, "demanderLienConnexion", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"demanderLienConnexion">;
    await casDUsage.demanderLienConnexion.executer(corps);
    // Toujours 202 : la réponse ne dit pas si l'adresse a un compte.
    return reponse.code(202).send();
  });

  routeDuContrat(application, contexte, "utiliserLienConnexion", async (requete, reponse) => {
    const { jeton } = requete.params as ParametresChemin<"utiliserLienConnexion">;
    const ouverte = await casDUsage.utiliserLienConnexion.executer({
      jeton,
      ...jetonSessionActuel(requete),
    });
    return repondreSession(reponse, ouverte);
  });

  routeDuContrat(application, contexte, "fermerSession", async (requete, reponse) => {
    await casDUsage.fermerSession.executer(requete.identite);
    return reponse.code(204).clearCookie(COOKIE_SESSION, OPTIONS_EFFACEMENT).send();
  });
}
