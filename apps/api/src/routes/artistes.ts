import { creerSlug, FormatImageNonSupporte } from "@avant-premiere/core";

import { corpsBinaire } from "../http/binaire.js";
import { routeDuContrat } from "../http/routes-contrat.js";
import {
  presenterArtiste,
  presenterProjetPublic,
  presenterSonPublic,
} from "../presentation/artistes.js";

import type { CasDUsage } from "../cas-d-usage.js";
import type {
  CorpsReponse,
  CorpsRequete,
  ParametresChemin,
  ParametresRequete,
} from "../contrat/types.js";
import type { ContexteRoutes } from "../http/contexte.js";
import type { ModificationProfil, Slug } from "@avant-premiere/core";
import type { FastifyInstance } from "fastify";

const TYPES_IMAGE = ["image/jpeg", "image/png"];

function page(requete: { page?: number; limit?: number }): { page: number; limit: number } {
  return { page: requete.page ?? 1, limit: requete.limit ?? 20 };
}

/** Lignes 23 à 26 du contrat (écran 11) : la page publique et sa modification. */
export function routesArtistes(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  routeDuContrat(application, contexte, "lireArtiste", async (requete, reponse) => {
    const { slug } = requete.params as ParametresChemin<"lireArtiste">;
    const { jeton } = requete.query as ParametresRequete<"lireArtiste">;
    // Vue d'un invité (écart M7g) : propre à ce lien, jamais en cache partagé.
    if (jeton !== undefined) void reponse.header("cache-control", "private, no-store");
    return presenterArtiste(await casDUsage.lireArtiste.executer(slug as Slug, jeton));
  });

  routeDuContrat(application, contexte, "listerSonsArtiste", async (requete) => {
    const { slug } = requete.params as ParametresChemin<"listerSonsArtiste">;
    const parametres = requete.query as ParametresRequete<"listerSonsArtiste">;
    const pagination = page(parametres);
    const resultat = await casDUsage.listerSonsArtiste.executer(
      slug as Slug,
      parametres.tri ?? "-publieLe",
      pagination,
    );
    const representation: CorpsReponse<"listerSonsArtiste", 200> = {
      elements: resultat.elements.map(presenterSonPublic),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });

  routeDuContrat(application, contexte, "listerProjetsArtiste", async (requete) => {
    const { slug } = requete.params as ParametresChemin<"listerProjetsArtiste">;
    const parametres = requete.query as ParametresRequete<"listerProjetsArtiste">;
    const pagination = page(parametres);
    const resultat = await casDUsage.listerProjetsArtiste.executer(
      slug as Slug,
      parametres.a_venir ?? false,
      pagination,
    );
    const representation: CorpsReponse<"listerProjetsArtiste", 200> = {
      elements: resultat.elements.map(presenterProjetPublic),
      pagination: { ...pagination, total: resultat.total },
    };
    return representation;
  });

  routeDuContrat(application, contexte, "modifierMonProfil", async (requete) => {
    const { slug, ...reste } = requete.body as CorpsRequete<"modifierMonProfil">;
    const modification: ModificationProfil = {
      ...reste,
      ...(slug === undefined ? {} : { slug: creerSlug(slug) }),
    };
    return presenterArtiste(
      await casDUsage.modifierMonProfil.executer(requete.identite, modification),
    );
  });
}

/** Lignes 27 et 28 : photo et bannière, reçues en flux (routes à corps binaire). */
export function routesImagesArtiste(
  application: FastifyInstance,
  casDUsage: CasDUsage,
  contexte: ContexteRoutes,
): void {
  for (const [operation, image] of [
    ["remplacerPhoto", "photo"],
    ["remplacerBanniere", "banniere"],
  ] as const) {
    routeDuContrat(application, contexte, operation, async (requete) => {
      const contenu = corpsBinaire(requete, TYPES_IMAGE, () => new FormatImageNonSupporte());
      return presenterArtiste(
        await casDUsage.remplacerImageProfil.executer(requete.identite, image, contenu),
      );
    });
  }
}
