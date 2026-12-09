import {
  COOKIE_INVITE,
  COOKIE_SESSION,
  OPTIONS_EFFACEMENT,
  optionsCookieSession,
} from "./cookies.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { Identite } from "@avant-premiere/core";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

declare module "fastify" {
  interface FastifyRequest {
    /** Qui fait la requête, d'après ses cookies ; chaque cas d'usage vérifie ses droits. */
    identite: Identite;
  }
}

function suivreLeCookieDeSession(
  requete: FastifyRequest,
  reponse: FastifyReply,
  identite: Identite,
): void {
  const jeton = requete.cookies[COOKIE_SESSION];
  if (jeton === undefined) return;
  if (identite.compte === null) {
    // Jeton inconnu ou expiré : on le retire du navigateur.
    reponse.clearCookie(COOKIE_SESSION, OPTIONS_EFFACEMENT);
  } else if (identite.compte.sessionProlongee) {
    reponse.setCookie(COOKIE_SESSION, jeton, optionsCookieSession(identite.compte.sessionExpireLe));
  }
}

/** Reconnaît la personne avant chaque gestionnaire (session, puis invité). */
export function enregistrerIdentification(
  application: FastifyInstance,
  casDUsage: CasDUsage,
): void {
  // Fastify 5 : une décoration de type objet part de null et se remplit à chaque requête.
  application.decorateRequest("identite", null as unknown as Identite);
  application.addHook("preHandler", async (requete, reponse) => {
    const session = requete.cookies[COOKIE_SESSION];
    const invite = requete.cookies[COOKIE_INVITE];
    const identite = await casDUsage.identifier.executer({
      ...(session === undefined ? {} : { session }),
      ...(invite === undefined ? {} : { invite }),
    });
    requete.identite = identite;
    suivreLeCookieDeSession(requete, reponse, identite);
  });
}
