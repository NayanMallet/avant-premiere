import { FormatAudioNonSupporte } from "@avant-premiere/core";

import { corpsBinaire } from "../http/binaire.js";
import { routeDuContrat } from "../http/routes-contrat.js";
import {
  cheminVersion,
  lienAudio,
  presenterVersion,
  presenterVersionListee,
} from "../presentation/sons.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type { CorpsReponse, CorpsRequete } from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { IdSon, IdVersion, VersionsDuSon } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

/** Contrat, ligne 38 : les quatre formats acceptés, annoncés par le client. */
const TYPES_AUDIO = ["audio/wav", "audio/mpeg", "audio/flac", "audio/aiff"];

function presenterListe({ son, versions }: VersionsDuSon): CorpsReponse<"listerVersions", 200> {
  return {
    elements: versions.map((version) => presenterVersionListee(version, son.versionPrincipaleId)),
  };
}

/** Lignes 36, 37 et 39 à 42 du contrat (écrans 1, 7 et 9). */
export function routesVersions(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "listerVersions", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    return presenterListe(await casDUsage.listerVersions.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "creerVersion", async (requete, reponse) => {
    const { id } = requete.params as { id: IdSon };
    const { libelle } = requete.body as CorpsRequete<"creerVersion">;
    const version = await casDUsage.creerVersion.executer(requete.identite, id, libelle);
    const representation: CorpsReponse<"creerVersion", 201> = {
      id: version.id,
      libelle: version.libelle,
      principale: false,
      statut: version.statut,
      liens: { self: { href: cheminVersion(version) }, audio: lienAudio(version) },
    };
    return reponse.code(201).header("location", cheminVersion(version)).send(representation);
  });

  routeDuContrat(application, contexte, "lireVersion", async (requete) => {
    const { id } = requete.params as { id: IdVersion };
    return presenterVersion(await casDUsage.lireVersion.executer(requete.identite, id));
  });

  routeDuContrat(application, contexte, "modifierVersion", async (requete) => {
    const { id } = requete.params as { id: IdVersion };
    const { libelle } = requete.body as CorpsRequete<"modifierVersion">;
    return presenterVersion(
      await casDUsage.modifierVersion.executer(requete.identite, id, libelle),
    );
  });

  routeDuContrat(application, contexte, "supprimerVersion", async (requete, reponse) => {
    const { id } = requete.params as { id: IdVersion };
    await casDUsage.supprimerVersion.executer(requete.identite, id);
    return reponse.code(204).send();
  });

  routeDuContrat(application, contexte, "ordonnerVersions", async (requete) => {
    const { id } = requete.params as { id: IdSon };
    const { versions } = requete.body as { versions: IdVersion[] };
    return presenterListe(
      await casDUsage.ordonnerVersions.executer(requete.identite, id, versions),
    );
  });
}

/** Ligne 38 : l'audio d'une version, reçu en flux (route à corps binaire). */
export function routesAudio(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "deposerAudio", async (requete, reponse) => {
    const { id } = requete.params as { id: IdVersion };
    const contenu = corpsBinaire(requete, TYPES_AUDIO, () => new FormatAudioNonSupporte());
    const version = await casDUsage.deposerAudio.executer(requete.identite, id, contenu);
    const representation: CorpsReponse<"deposerAudio", 202> = {
      id: version.id,
      statut: version.statut,
      dureeMs: version.dureeMs ?? 0,
      liens: { self: { href: cheminVersion(version) } },
    };
    return reponse.code(202).header("location", cheminVersion(version)).send(representation);
  });
}
