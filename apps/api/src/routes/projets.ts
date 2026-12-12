import { FormatImageNonSupporte } from "@avant-premiere/core";

import { corpsBinaire } from "../http/binaire.js";
import { routeDuContrat } from "../http/routes-contrat.js";
import {
  cheminProjet,
  presenterClassement,
  presenterProjet,
  presenterProjetsDuSon,
  presenterResumeProjet,
  presenterSonsDuProjet,
  presenterStatistiquesProjet,
  presenterValidation,
} from "../presentation/projets.js";

import { periodeDe, statistiquesEnCache } from "./statistiques.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete, ParametresRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdProjet, IdSon } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

const TYPES_IMAGE = ["image/jpeg", "image/png"];

/** Lignes 35 et 43 à 54 du contrat (écrans 2, 6 et 10) : projets, tracklist, décisions. */
export function routesProjets(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "creerProjet", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"creerProjet">;
    const detail = await casDUsage.creerProjet.executer(requete.identite, corps);
    return reponse
      .code(201)
      .header("location", cheminProjet(detail.projet.id))
      .send(presenterProjet(detail));
  });

  routeDuContrat(application, contexte, "listerProjets", async (requete) => {
    const { page, limit, type, tri } = requete.query as ParametresRequete<"listerProjets">;
    const pagination = { page: page ?? 1, limit: limit ?? 20 };
    const resultat = await casDUsage.listerProjets.executer(
      requete.identite,
      { tri: tri ?? "-creeLe", ...(type === undefined ? {} : { type }) },
      pagination,
    );
    const representation: CorpsReponse<"listerProjets", 200> = {
      elements: resultat.elements.map(presenterResumeProjet),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });

  routeDuContrat(application, contexte, "lireProjet", async (requete) => {
    const { id } = requete.params as { id: IdProjet };
    return presenterProjet(await casDUsage.lireProjet.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "modifierProjet", async (requete) => {
    const { id } = requete.params as { id: IdProjet };
    const corps = requete.body as CorpsRequete<"modifierProjet">;
    return presenterProjet(await casDUsage.modifierProjet.executer(requete.identite, id, corps));
  });

  routeDuContrat(application, contexte, "supprimerProjet", async (requete, reponse) => {
    const { id } = requete.params as { id: IdProjet };
    await casDUsage.supprimerProjet.executer(requete.identite, id);
    return reponse.code(204).send();
  });

  routeDuContrat(application, contexte, "listerSonsDuProjet", async (requete) => {
    const { id } = requete.params as { id: IdProjet };
    return presenterSonsDuProjet(await casDUsage.listerSonsDuProjet.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "remplacerSonsDuProjet", async (requete) => {
    const { id } = requete.params as { id: IdProjet };
    const { sons } = requete.body as CorpsRequete<"remplacerSonsDuProjet">;
    const lignes = await casDUsage.remplacerSonsDuProjet.executer(
      requete.identite,
      id,
      sons.map((son) => ({ sonId: son.sonId as IdSon, decision: son.decision })),
    );
    return presenterSonsDuProjet(lignes);
  });

  routesSuiviProjets(application, casDUsage, contexte);
}

/** Lignes 51 à 54 et 35 : classement, statistiques, validation, projets d'un son. */
function routesSuiviProjets(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "lireClassement", async (requete, reponse) => {
    const { id } = requete.params as { id: IdProjet };
    const { critere } = requete.query as ParametresRequete<"lireClassement">;
    const classement = await casDUsage.lireClassement.executer(
      requete.identite,
      id,
      critere ?? "global",
    );
    return statistiquesEnCache(requete, reponse, presenterClassement(classement));
  });

  routeDuContrat(application, contexte, "lireStatistiquesProjet", async (requete, reponse) => {
    const { id } = requete.params as { id: IdProjet };
    const parametres = requete.query as ParametresRequete<"lireStatistiquesProjet">;
    const stats = await casDUsage.lireStatistiquesProjet.executer(
      requete.identite,
      id,
      periodeDe(parametres),
    );
    return statistiquesEnCache(requete, reponse, presenterStatistiquesProjet(stats));
  });

  routeDuContrat(application, contexte, "validerTracklist", async (requete, reponse) => {
    const { id } = requete.params as { id: IdProjet };
    const validation = await casDUsage.validerTracklist.executer(requete.identite, id);
    return reponse.code(201).send(presenterValidation(validation));
  });

  routeDuContrat(application, contexte, "deverrouillerTracklist", async (requete, reponse) => {
    const { id } = requete.params as { id: IdProjet };
    await casDUsage.deverrouillerTracklist.executer(requete.identite, id);
    return reponse.code(204).send();
  });

  routeDuContrat(application, contexte, "listerProjetsDuSon", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    return presenterProjetsDuSon(await casDUsage.listerProjetsDuSon.executer(requete.identite, id));
  });
}

/** Ligne 48 : la pochette du projet, reçue en flux (route à corps binaire). */
export function routesPochettesProjets(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "remplacerPochetteProjet", async (requete) => {
    const { id } = requete.params as { id: IdProjet };
    const contenu = corpsBinaire(requete, TYPES_IMAGE, () => new FormatImageNonSupporte());
    return presenterProjet(
      await casDUsage.deposerPochetteProjet.executer(requete.identite, id, contenu),
    );
  });
}
