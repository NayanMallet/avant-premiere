import {
  ErreurMetier,
  PartageIndisponible,
  TropDeRequetes,
  ValeursInvalides,
} from "@avant-premiere/core";

import { CATALOGUE_PROBLEMES } from "./catalogue-problemes.js";
import { traduireErreursValidation } from "./validation.js";

import type { SlugProbleme } from "./catalogue-problemes.js";
import type { ErreurDeChamp } from "@avant-premiere/core";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";

const TYPE_PROBLEMES = "https://api.avant-premiere.example/problemes/";
const TYPE_PROBLEME_JSON = "application/problem+json; charset=utf-8";
const ERREURS_MAX = 50;

interface Probleme {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail?: string;
  readonly instance: string;
  readonly errors?: readonly { readonly pointer: string; readonly detail: string }[];
  readonly artiste?: { readonly nomScene: string };
}

/**
 * Erreur HTTP sans équivalent métier (format, méthode, débit…), levée par
 * l'adaptateur HTTP lui-même.
 */
export class ErreurHttp extends Error {
  constructor(
    readonly slug: SlugProbleme,
    detail: string,
    readonly entetes: Readonly<Record<string, string>> = {},
  ) {
    super(detail);
  }
}

interface ProblemeAEnvoyer {
  readonly slug: SlugProbleme | "about:blank";
  readonly detail?: string;
  readonly champs?: readonly ErreurDeChamp[];
  readonly nomScene?: string;
  readonly entetes?: Readonly<Record<string, string>>;
}

function construire(probleme: ProblemeAEnvoyer, instance: string): Probleme {
  const { slug } = probleme;
  const { statut, titre } =
    slug === "about:blank"
      ? { statut: 500, titre: "Internal Server Error" }
      : CATALOGUE_PROBLEMES[slug];
  return {
    type: slug === "about:blank" ? "about:blank" : `${TYPE_PROBLEMES}${slug}`,
    title: titre,
    status: statut,
    ...(probleme.detail === undefined ? {} : { detail: probleme.detail }),
    instance,
    ...(probleme.champs === undefined
      ? {}
      : {
          // Au plus 50 erreurs, comme le contrat (ProblemeValidation.errors).
          errors: probleme.champs.slice(0, ERREURS_MAX).map((champ) => ({
            pointer: `#${champ.pointeur}`,
            detail: champ.detail,
          })),
        }),
    ...(probleme.nomScene === undefined ? {} : { artiste: { nomScene: probleme.nomScene } }),
  };
}

/** L'identifiant de la requête, le même dans les journaux et dans `instance`. */
function instanceDe(requete: FastifyRequest): string {
  return `urn:uuid:${requete.id}`;
}

export function envoyerProbleme(reponse: FastifyReply, probleme: ProblemeAEnvoyer): FastifyReply {
  const corps = construire(probleme, instanceDe(reponse.request));
  for (const [nom, valeur] of Object.entries(probleme.entetes ?? {})) reponse.header(nom, valeur);
  return reponse
    .code(corps.status)
    .header("content-type", TYPE_PROBLEME_JSON)
    .header("content-language", "fr")
    .serializer((valeur) => JSON.stringify(valeur))
    .send(corps);
}

/** Erreurs de Fastify (analyse du corps, type de contenu) traduites en slugs du contrat. */
const ERREURS_FASTIFY: Readonly<Record<string, ProblemeAEnvoyer>> = {
  FST_ERR_CTP_INVALID_MEDIA_TYPE: {
    slug: "format-non-supporte",
    detail: "Envoie le corps en application/json.",
  },
  FST_ERR_CTP_EMPTY_JSON_BODY: { slug: "requete-illisible", detail: "Le corps JSON est vide." },
  FST_ERR_CTP_INVALID_JSON_BODY: {
    slug: "requete-illisible",
    detail: "Le corps n'est pas du JSON valide.",
  },
  FST_ERR_CTP_BODY_TOO_LARGE: {
    slug: "requete-illisible",
    detail: "Le corps de la requête est trop volumineux.",
  },
  FST_ERR_CTP_INVALID_CONTENT_LENGTH: {
    slug: "requete-illisible",
    detail: "La longueur annoncée du corps est fausse.",
  },
};

function depuisErreurMetier(erreur: ErreurMetier): ProblemeAEnvoyer {
  const slug = erreur.slug as SlugProbleme;
  if (erreur instanceof ValeursInvalides)
    return { slug, detail: erreur.message, champs: erreur.erreurs };
  if (erreur instanceof PartageIndisponible)
    return { slug, detail: erreur.message, nomScene: erreur.nomScene };
  if (erreur instanceof TropDeRequetes)
    return {
      slug,
      detail: erreur.message,
      entetes: { "retry-after": String(erreur.reessaiDansSecondes) },
    };
  return { slug, detail: erreur.message };
}

/** Au plus cinq noms de paramètres, encodés : le détail reste court et sans contrôle. */
function parametresRefuses(validation: NonNullable<FastifyError["validation"]>): string {
  const noms = traduireErreursValidation(validation).map((champ) => champ.pointeur.slice(1));
  const cites = noms.slice(0, 5).map((nom) => (nom.length > 40 ? `${nom.slice(0, 40)}…` : nom));
  const reste =
    noms.length > cites.length ? ` et ${String(noms.length - cites.length)} autre(s)` : "";
  return `Paramètre refusé : ${cites.join(", ")}${reste}.`;
}

function depuisErreurFastify(erreur: FastifyError): ProblemeAEnvoyer | undefined {
  if (erreur.validation !== undefined) {
    // Un paramètre de chemin mal formé désigne une ressource qui ne peut pas exister.
    if (erreur.validationContext === "params") {
      return {
        slug: "ressource-introuvable",
        detail: "Cette ressource n'existe pas ou n'est pas accessible.",
      };
    }
    // Un en-tête du contrat (If-None-Match) est un paramètre comme ceux de la requête.
    if (erreur.validationContext === "querystring" || erreur.validationContext === "headers") {
      return { slug: "filtre-invalide", detail: parametresRefuses(erreur.validation) };
    }
    const champs = traduireErreursValidation(erreur.validation);
    return { slug: "valeurs-invalides", detail: "Corrige les champs signalés.", champs };
  }
  if (erreur.code in ERREURS_FASTIFY) return ERREURS_FASTIFY[erreur.code];
  // Un JSON mal formé, quel que soit le code exact que lui donne Fastify.
  if (erreur instanceof SyntaxError && erreur.statusCode === 400) {
    return { slug: "requete-illisible", detail: "Le corps n'est pas du JSON valide." };
  }
  return undefined;
}

/**
 * Le convertisseur unique : erreur métier ou technique → problem details
 * (RFC 9457). Une erreur inattendue devient un 500 `about:blank` : la pile
 * reste dans les journaux, jamais dans la réponse.
 */
export function gererErreur(
  erreur: unknown,
  requete: FastifyRequest,
  reponse: FastifyReply,
): FastifyReply {
  if (erreur instanceof ErreurMetier) return envoyerProbleme(reponse, depuisErreurMetier(erreur));
  if (erreur instanceof ErreurHttp) {
    return envoyerProbleme(reponse, {
      slug: erreur.slug,
      detail: erreur.message,
      entetes: erreur.entetes,
    });
  }
  const traduite = depuisErreurFastify(erreur as FastifyError);
  if (traduite !== undefined) return envoyerProbleme(reponse, traduite);
  requete.log.error({ err: erreur }, "erreur inattendue");
  return envoyerProbleme(reponse, { slug: "about:blank" });
}
