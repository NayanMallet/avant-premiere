import { routeDuContrat } from "../http/routes-contrat.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type {
  CorpsReponse,
  CorpsRequete,
  ParametresChemin,
  ParametresRequete,
} from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { Compte } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

/** Représentation d'un compte dans le contrat (dates ISO 8601). */
function presenterCompte(compte: Compte): CorpsReponse<"lireMonCompte", 200> {
  return {
    id: compte.id,
    email: compte.email,
    prenom: compte.prenom,
    role: compte.role,
    langue: compte.langue,
    suppressionPrevueLe: compte.suppressionPrevueLe?.toISOString() ?? null,
    creeLe: compte.creeLe.toISOString(),
  };
}

/** Lignes 1, 6 à 16 du contrat. */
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

  routeDuContrat(application, contexte, "lirePreferences", async (requete) => {
    return casDUsage.lirePreferences.executer(requete.identite);
  });

  routeDuContrat(application, contexte, "remplacerPreferences", async (requete) => {
    const corps = requete.body as CorpsRequete<"remplacerPreferences">;
    return casDUsage.remplacerPreferences.executer(requete.identite, corps);
  });

  routeDuContrat(application, contexte, "lirePreferencesNotifications", async (requete) => {
    return casDUsage.lirePreferencesNotifications.executer(requete.identite);
  });

  routeDuContrat(application, contexte, "remplacerPreferencesNotifications", async (requete) => {
    const corps = requete.body as CorpsRequete<"remplacerPreferencesNotifications">;
    return casDUsage.remplacerPreferencesNotifications.executer(requete.identite, corps);
  });

  routeDuContrat(application, contexte, "changerMotDePasse", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"changerMotDePasse">;
    await casDUsage.changerMotDePasse.executer(requete.identite, corps);
    return reponse.code(204).send();
  });

  routeDuContrat(application, contexte, "changerEmail", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"changerEmail">;
    await casDUsage.changerEmail.executer(requete.identite, corps);
    return reponse.code(202).send();
  });

  routeDuContrat(application, contexte, "confirmerEmail", async (requete, reponse) => {
    const { jeton } = requete.params as ParametresChemin<"confirmerEmail">;
    await casDUsage.confirmerEmail.executer(jeton);
    return reponse.code(204).send();
  });

  routeDuContrat(application, contexte, "lireStockage", async (requete) => {
    return casDUsage.lireStockage.executer(requete.identite);
  });

  routeDuContrat(application, contexte, "lireBibliotheque", async (requete) => {
    const parametres = requete.query as ParametresRequete<"lireBibliotheque">;
    const pagination = { page: parametres.page ?? 1, limit: parametres.limit ?? 20 };
    const resultat = await casDUsage.lireBibliotheque.executer(
      requete.identite,
      parametres.tri ?? "-ajouteLe",
      pagination,
    );
    const representation: CorpsReponse<"lireBibliotheque", 200> = {
      elements: resultat.elements.map((element) => ({
        ...element,
        ajouteLe: element.ajouteLe.toISOString(),
      })),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });
}
