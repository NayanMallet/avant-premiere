import { randomUUID } from "node:crypto";

import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";

import { compilateurValidation } from "./contrat/validateur.js";
import { accepterCorpsBruts } from "./http/binaire.js";
import { enregistrerIdentification } from "./http/identite.js";
import { envoyerProbleme, ErreurHttp, gererErreur } from "./http/problemes.js";
import { cheminConnu } from "./http/routes-contrat.js";
import { enregistrerGardes } from "./http/securite.js";
import { routesArtistes, routesImagesArtiste } from "./routes/artistes.js";
import { routesCommentaires } from "./routes/commentaires.js";
import { routesComptes } from "./routes/comptes.js";
import { routesDonneesCompte } from "./routes/donnees-compte.js";
import { routesEcoutes } from "./routes/ecoutes.js";
import { routesInvites } from "./routes/invites.js";
import { routesMonCompte } from "./routes/mon-compte.js";
import { routesPartages } from "./routes/partages.js";
import { routesPochettesProjets, routesProjets } from "./routes/projets.js";
import { routesSessions } from "./routes/sessions.js";
import { routesSondages } from "./routes/sondages.js";
import { routesPochettes, routesSons } from "./routes/sons.js";
import { routesStatistiques } from "./routes/statistiques.js";
import { routesSupervision } from "./routes/supervision.js";
import { routesAudio, routesVersions } from "./routes/versions.js";

import type { CasDUsage, Sondes } from "./cas-d-usage.js";
import type { SchemasOperation } from "./contrat/contrat.js";
import type { IdOperation } from "./contrat/types.js";
import type { ContexteRoutes, Limite, RegistreMethodes } from "./http/contexte.js";
import type {
  FastifyError,
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
  FastifyServerOptions,
} from "fastify";

const PREFIXE_VERSION = "/v1";
/** Un corps JSON de l'API tient en quelques kilo-octets (OWASP API4). */
const TAILLE_CORPS_MAX_OCTETS = 16 * 1024;
/**
 * Une requête reçue en entier en 5 minutes au plus (OWASP API4) : Fastify n'en
 * fixe aucune, un client lent garderait une connexion ouverte sans fin. Cinq
 * minutes laissent passer un fichier audio de 200 Mo sur une connexion modeste.
 */
export const DELAI_REQUETE_MAX_MS = 5 * 60_000;

export interface LimitesDebit {
  /** Toutes les routes, par adresse IP. */
  readonly globale: Limite;
  /** Limites renforcées (OWASP API2 et API6) : inscription, connexion, liens, invités. */
  readonly renforcees: Readonly<Partial<Record<IdOperation, Limite>>>;
}

export const LIMITES_PAR_DEFAUT: LimitesDebit = {
  globale: { max: 300, fenetreMs: 60_000 },
  renforcees: {
    creerCompte: { max: 5, fenetreMs: 60_000 },
    ouvrirSession: { max: 10, fenetreMs: 60_000 },
    demanderLienConnexion: { max: 5, fenetreMs: 60_000 },
    utiliserLienConnexion: { max: 10, fenetreMs: 60_000 },
    creerInvite: { max: 20, fenetreMs: 60_000 },
    // Un formulaire public qui écrit en base : borné comme l'inscription (OWASP API4).
    demanderNouveauLien: { max: 5, fenetreMs: 60_000 },
    // Écrit en base au nom d'un invité sans compte : assez pour réagir, pas pour inonder.
    commenterSon: { max: 30, fenetreMs: 60_000 },
    // Ligne 8 prouve un mot de passe : bornée comme la connexion (force brute).
    changerMotDePasse: { max: 10, fenetreMs: 60_000 },
    // Lignes 9 et 10 envoient un e-mail ou consomment un jeton.
    changerEmail: { max: 5, fenetreMs: 60_000 },
    confirmerEmail: { max: 10, fenetreMs: 60_000 },
    // Ligne 17 lance un travail lourd (lecture de tout le compte, archive, e-mail).
    demanderExport: { max: 3, fenetreMs: 60 * 60_000 },
  },
};

/**
 * Fuzzing du contrat (M7) : des milliers de requêtes par minute depuis une
 * seule adresse ; les limites renforcées cacheraient tout le reste derrière des 429.
 */
export const LIMITES_FUZZING: LimitesDebit = {
  globale: { max: 100_000, fenetreMs: 60_000 },
  renforcees: {},
};

export interface OptionsApplication {
  readonly casDUsage: CasDUsage;
  readonly sondes: Sondes;
  readonly contrat: ReadonlyMap<string, SchemasOperation>;
  readonly originesAutorisees: readonly string[];
  readonly limites?: LimitesDebit;
  readonly journal?: FastifyServerOptions["logger"];
  /** Derrière un proxy inverse : l'adresse du client vient de X-Forwarded-For. */
  readonly derriereProxy?: boolean;
}

async function enregistrerPlugins(
  application: FastifyInstance,
  options: OptionsApplication,
): Promise<void> {
  const limites = options.limites ?? LIMITES_PAR_DEFAUT;
  await application.register(helmet);
  await application.register(cors, {
    origin: [...options.originesAutorisees],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    exposedHeaders: [
      "Location",
      "RateLimit-Limit",
      "RateLimit-Remaining",
      "RateLimit-Reset",
      "Retry-After",
    ],
  });
  await application.register(cookie);
  await application.register(rateLimit, {
    max: limites.globale.max,
    timeWindow: limites.globale.fenetreMs,
    // En-têtes RateLimit-* du brouillon IETF, ceux que décrit le contrat.
    enableDraftSpec: true,
    errorResponseBuilder: (_requete, contexte) =>
      new ErreurHttp("trop-de-requetes", `Trop de requêtes. Réessaie dans ${contexte.after}.`),
  });
}

/**
 * Construit l'application Fastify à partir de cas d'usage déjà câblés : la
 * même fonction sert en production (racine de composition) et en test (faux
 * en mémoire).
 */
export async function construireApplication(options: OptionsApplication): Promise<FastifyInstance> {
  const application = Fastify({
    logger: options.journal ?? false,
    genReqId: () => randomUUID(),
    bodyLimit: TAILLE_CORPS_MAX_OCTETS,
    requestTimeout: DELAI_REQUETE_MAX_MS,
    trustProxy: options.derriereProxy ?? false,
    // Les chemins du contrat sont sensibles à la casse et sans barre finale. Un
    // paramètre de chemin trop long est validé comme les autres (404), pas
    // refusé d'un 414 absent du contrat (trouvé par le fuzzing, M7).
    routerOptions: { ignoreTrailingSlash: false, caseSensitive: true, maxParamLength: 2048 },
  });
  application.setValidatorCompiler(compilateurValidation());
  // L'API ne lit que du JSON : un corps text/plain répond 415, il n'est pas lu.
  application.removeContentTypeParser("text/plain");
  const registre: RegistreMethodes = new Map();
  const horsRoute = (requete: FastifyRequest, reponse: FastifyReply): FastifyReply => {
    const chemin = cheminConnu(registre, requete.url.slice(PREFIXE_VERSION.length));
    if (requete.url.startsWith(PREFIXE_VERSION) && chemin !== undefined) {
      const permises = [...(registre.get(chemin) ?? [])].join(", ");
      return envoyerProbleme(reponse, {
        slug: "methode-non-autorisee",
        detail: `Méthodes permises sur ce chemin : ${permises}.`,
        entetes: { allow: permises },
      });
    }
    return envoyerProbleme(reponse, {
      slug: "ressource-introuvable",
      detail: "Cette ressource n'existe pas ou n'est pas accessible.",
    });
  };
  application.setErrorHandler((erreur: FastifyError, requete, reponse) =>
    // Une méthode qui porte un corps (QUERY…) sans Content-Type échoue avant le routage :
    // sans route, c'est un 405 ou un 404 comme les autres méthodes (trouvé par le fuzzing, M7).
    erreur.code === "FST_ERR_ROUTE_MISSING_CONTENT_TYPE"
      ? horsRoute(requete, reponse)
      : gererErreur(erreur, requete, reponse),
  );

  await enregistrerPlugins(application, options);
  enregistrerGardes(application, options.originesAutorisees);

  application.setNotFoundHandler(horsRoute);

  await application.register(
    (version, _options, termine) => {
      enregistrerIdentification(version, options.casDUsage);
      const contexte: ContexteRoutes = {
        contrat: options.contrat,
        registre,
        prefixe: PREFIXE_VERSION,
        limitesRenforcees: (options.limites ?? LIMITES_PAR_DEFAUT).renforcees,
      };
      routesComptes(version, options.casDUsage, contexte);
      routesMonCompte(version, options.casDUsage, contexte);
      routesDonneesCompte(version, options.casDUsage, contexte);
      routesSessions(version, options.casDUsage, contexte);
      routesInvites(version, options.casDUsage, contexte);
      routesArtistes(version, options.casDUsage, contexte);
      routesSons(version, options.casDUsage, contexte);
      routesVersions(version, options.casDUsage, contexte);
      routesPartages(version, options.casDUsage, contexte);
      routesEcoutes(version, options.casDUsage, contexte);
      routesCommentaires(version, options.casDUsage, contexte);
      routesSondages(version, options.casDUsage, contexte);
      routesProjets(version, options.casDUsage, contexte);
      routesStatistiques(version, options.casDUsage, contexte);
      routesSupervision(version, options.sondes, contexte);
      // Fichiers audio et images : corps bruts, lus en flux par le cas d'usage.
      void version.register((binaire, _optionsBinaire, fin) => {
        accepterCorpsBruts(binaire);
        routesAudio(binaire, options.casDUsage, contexte);
        routesPochettes(binaire, options.casDUsage, contexte);
        routesPochettesProjets(binaire, options.casDUsage, contexte);
        routesImagesArtiste(binaire, options.casDUsage, contexte);
        fin();
      });
      termine();
    },
    { prefix: PREFIXE_VERSION },
  );
  return application;
}
