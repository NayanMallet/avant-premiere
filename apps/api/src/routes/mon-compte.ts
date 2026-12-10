import { routeDuContrat } from "../http/routes-contrat.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type {
  CorpsReponse,
  CorpsRequete,
  ParametresChemin,
  ParametresRequete,
} from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { FastifyInstance } from "fastify";

/**
 * Lignes 8 à 16, 19 et 20 : sécurité, préférences, stockage, bibliothèque
 * et suppression du compte connecté (écrans 12 et 16).
 */
export function routesMonCompte(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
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
