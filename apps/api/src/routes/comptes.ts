import { routeDuContrat } from "../http/routes-contrat.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { Compte, MonCompte } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

/** Représentation d'un compte dans le contrat (dates ISO 8601). */
function presenterCompte(compte: Compte | MonCompte): CorpsReponse<"lireMonCompte", 200> {
  return {
    id: compte.id,
    email: compte.email,
    prenom: compte.prenom,
    role: compte.role,
    langue: compte.langue,
    suppressionPrevueLe: compte.suppressionPrevueLe?.toISOString() ?? null,
    creeLe: compte.creeLe.toISOString(),
    ...("artiste" in compte ? { artiste: compte.artiste } : {}),
  };
}

/** Lignes 1, 6 et 7 du contrat : le compte lui-même. */
export function routesComptes(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "creerCompte", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"creerCompte">;
    const { compte, lienEnvoye } = await casDUsage.creerCompte.executer(corps, requete.identite);
    if (lienEnvoye) return reponse.code(202).send(presenterCompte(compte));
    return reponse
      .code(201)
      .header("location", `${contexte.prefixe}/comptes/moi`)
      .send(presenterCompte(compte));
  });

  routeDuContrat(application, contexte, "lireMonCompte", async (requete) => {
    return presenterCompte(await casDUsage.lireMonCompte.executer(requete.identite));
  });

  routeDuContrat(application, contexte, "modifierMonCompte", async (requete) => {
    const corps = requete.body as CorpsRequete<"modifierMonCompte">;
    return presenterCompte(await casDUsage.modifierMonCompte.executer(requete.identite, corps));
  });
}
