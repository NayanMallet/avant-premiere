import type { components } from "@avant-premiere/contract";

type CorpsProbleme =
  components["schemas"]["ProblemeValidation"] | components["schemas"]["Probleme"];

const PREFIXE_TYPE = "https://api.avant-premiere.example/problemes/";

/** Messages plus clairs que le `detail` de l'API, quand il y a mieux à dire à l'écran. */
const MESSAGES: Readonly<Record<string, string>> = {
  "trop-de-requetes": "Trop d'essais d'un coup. Patiente une minute, puis réessaie.",
  "erreur-reseau": "Impossible de joindre Avant-première. Vérifie ta connexion, puis réessaie.",
  inattendue: "Quelque chose s'est mal passé de notre côté. Réessaie dans un instant.",
};

function slugDe(type: string | undefined): string {
  return type?.startsWith(PREFIXE_TYPE) === true ? type.slice(PREFIXE_TYPE.length) : "inattendue";
}

/** Première erreur de chaque champ, indexée par nom de champ (`#/email` → `email`). */
function champsEnErreur(probleme: Partial<CorpsProbleme>): Record<string, string> {
  const champs: Record<string, string> = {};
  for (const erreur of "errors" in probleme ? (probleme.errors ?? []) : []) {
    const champ = erreur.pointer.replace(/^#\//u, "").split("/")[0] ?? "";
    champs[champ] ??= erreur.detail;
  }
  return champs;
}

/**
 * Une réponse d'erreur de l'API (problem details, RFC 9457), prête pour
 * l'écran : un slug, un message en français et les erreurs par champ.
 */
export class ProblemeApi extends Error {
  constructor(
    readonly slug: string,
    readonly statut: number,
    message: string,
    /** Erreurs par champ, indexées par nom de champ (pointeur `#/email` → `email`). */
    readonly champs: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "ProblemeApi";
  }

  static depuisReponse(corps: unknown, statut: number): ProblemeApi {
    const probleme = (
      typeof corps === "object" && corps !== null ? corps : {}
    ) as Partial<CorpsProbleme>;
    const slug = slugDe(probleme.type);
    const message = MESSAGES[slug] ?? probleme.detail ?? MESSAGES.inattendue ?? "";
    return new ProblemeApi(slug, statut, message, champsEnErreur(probleme));
  }

  static reseau(): ProblemeApi {
    return new ProblemeApi("erreur-reseau", 0, MESSAGES["erreur-reseau"] ?? "");
  }
}

interface ResultatFetch<T> {
  readonly data?: T;
  readonly error?: unknown;
  readonly response: Response;
}

/**
 * Attend un appel openapi-fetch : renvoie les données, ou lève un ProblemeApi
 * que les composants savent afficher.
 */
export async function appeler<T>(appel: Promise<ResultatFetch<T>>): Promise<T> {
  let resultat: ResultatFetch<T>;
  try {
    resultat = await appel;
  } catch {
    throw ProblemeApi.reseau();
  }
  if (!resultat.response.ok)
    throw ProblemeApi.depuisReponse(resultat.error, resultat.response.status);
  return resultat.data as T;
}
