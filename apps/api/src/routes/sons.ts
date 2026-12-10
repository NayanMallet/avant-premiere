import { FormatImageNonSupporte } from "@avant-premiere/core";

import { corpsBinaire } from "../http/binaire.js";
import { routeDuContrat } from "../http/routes-contrat.js";
import { cheminSon, lienAudio, presenterResumeSon, presenterSon } from "../presentation/sons.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete, ParametresRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdProjet, IdSon, IdVersion } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

const TYPES_IMAGE = ["image/jpeg", "image/png"];

/** Lignes 29 à 33 du contrat (écrans 6 à 9). */
export function routesSons(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "creerSon", async (requete, reponse) => {
    const corps = requete.body as CorpsRequete<"creerSon">;
    const { son, principale } = await casDUsage.creerSon.executer(corps, requete.identite);
    const representation: CorpsReponse<"creerSon", 201> = {
      id: son.id,
      titre: son.titre,
      visibilite: son.visibilite,
      statut: principale.statut,
      versionPrincipale: {
        id: principale.id,
        libelle: principale.libelle,
        statut: principale.statut,
      },
      liens: { self: { href: cheminSon(son.id) }, audio: lienAudio(principale) },
    };
    return reponse.code(201).header("location", cheminSon(son.id)).send(representation);
  });

  routeDuContrat(application, contexte, "listerSons", async (requete) => {
    const { page, limit, projet, visibilite, statut, q, tri } =
      requete.query as ParametresRequete<"listerSons">;
    const pagination = { page: page ?? 1, limit: limit ?? 20 };
    const resultat = await casDUsage.listerSons.executer(
      requete.identite,
      {
        tri: tri ?? "-creeLe",
        ...(projet === undefined ? {} : { projetId: projet as IdProjet }),
        ...(visibilite === undefined ? {} : { visibilite }),
        ...(statut === undefined ? {} : { statut }),
        ...(q === undefined ? {} : { recherche: q }),
      },
      pagination,
    );
    const representation: CorpsReponse<"listerSons", 200> = {
      elements: resultat.elements.map(presenterResumeSon),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });

  routeDuContrat(application, contexte, "lireSon", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    return presenterSon(await casDUsage.lireSon.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "modifierSon", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    const corps = requete.body as CorpsRequete<"modifierSon"> & { versionPrincipaleId?: IdVersion };
    return presenterSon(await casDUsage.modifierSon.executer(requete.identite, id, corps));
  });

  routeDuContrat(application, contexte, "supprimerSon", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSon };
    await casDUsage.supprimerSon.executer(requete.identite, id);
    return reponse.code(204).send();
  });
}

/** Ligne 34 : la pochette, reçue en flux (route à corps binaire). */
export function routesPochettes(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "remplacerPochetteSon", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    const contenu = corpsBinaire(requete, TYPES_IMAGE, () => new FormatImageNonSupporte());
    return presenterSon(await casDUsage.deposerPochetteSon.executer(requete.identite, id, contenu));
  });
}
