import { COOKIE_INVITE, OPTIONS_COOKIE_INVITE } from "../http/cookies.js";
import { routeDuContrat } from "../http/routes-contrat.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { Invite } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

function presenterInvite(invite: Invite): CorpsReponse<"modifierMonInvite", 200> {
  return { id: invite.id, prenom: invite.prenom, anonyme: invite.anonyme };
}

/** Lignes 21 et 22 du contrat. */
export function routesInvites(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "creerInvite", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"creerInvite">;
    const { invite, jeton } = await casDUsage.creerInvite.executer(corps, requete.identite);
    if (jeton !== null) reponse.setCookie(COOKIE_INVITE, jeton, OPTIONS_COOKIE_INVITE);
    const representation: CorpsReponse<"creerInvite", 201> = {
      ...presenterInvite(invite),
      partage: { jeton: corps.jetonPartage },
    };
    return reponse.code(201).send(representation);
  });

  routeDuContrat(application, contexte, "modifierMonInvite", async (requete) => {
    const corps = requete.body as CorpsRequete<"modifierMonInvite">;
    return presenterInvite(await casDUsage.modifierMonInvite.executer(requete.identite, corps));
  });
}
