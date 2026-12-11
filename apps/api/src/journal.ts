import { stdSerializers } from "pino";

import type { FastifyServerOptions } from "fastify";

/** Données personnelles et secrets jamais écrits dans les journaux. */
const CHAMPS_MASQUES = [
  "req.headers.cookie",
  "req.headers.authorization",
  'res.headers["set-cookie"]',
];

/**
 * Adresse IP pseudonymisée (RGPD, écart M1h) : IPv4 sans son dernier octet,
 * IPv6 réduite à son préfixe /48. Assez pour suivre un abus, pas une personne.
 */
export function pseudonymiserIp(ip: string | undefined): string | undefined {
  if (ip === undefined) return undefined;
  const ipv4 = /^(?:::ffff:)?(\d+\.\d+\.\d+)\.\d+$/u.exec(ip);
  if (ipv4 !== null) return `${ipv4[1] ?? ""}.0`;
  if (ip.includes(":")) {
    const [debut = ""] = ip.split("::");
    const groupes = debut.split(":").filter((groupe) => groupe !== "");
    return `${groupes.slice(0, 3).join(":")}::/48`;
  }
  return "inconnue";
}

/** Les segments de chemin qui portent un jeton secret (partage, connexion, e-mail). */
const CHEMINS_A_JETON = /(\/(?:partages|sessions\/liens|confirmations-email)\/)[^/?#]+/gu;

/** Une URL journalisée sans jeton : un journal lu par erreur n'ouvre aucun lien. */
export function masquerUrl(url: string): string {
  const [chemin = "", requete] = url.split("?", 2);
  const sansJeton = chemin.replaceAll(CHEMINS_A_JETON, "$1***");
  if (requete === undefined) return sansJeton;
  const parametres = new URLSearchParams(requete);
  if (parametres.has("jeton")) parametres.set("jeton", "***");
  return `${sansJeton}?${parametres.toString().replaceAll("%2A", "*")}`;
}

interface RequeteJournalisee {
  readonly method: string;
  readonly url: string;
  readonly ip?: string;
}

/** Une erreur SQL de Drizzle recopie les valeurs de la requête : elles restent hors du journal. */
function sansParametresSql(texte: string | undefined): string | undefined {
  return texte?.replaceAll(/\nparams: [^\n]*/gu, "\nparams: [masqués]");
}

interface ErreurJournalisee {
  readonly type: string;
  readonly message: string;
  readonly stack: string;
  readonly [autre: string]: unknown;
}

export const SERIALISEURS = {
  req: (requete: RequeteJournalisee): Readonly<Record<string, string | undefined>> => ({
    method: requete.method,
    url: masquerUrl(requete.url),
    ip: pseudonymiserIp(requete.ip),
  }),
  err: (erreur: Error): ErreurJournalisee => {
    const serialisee = stdSerializers.err(erreur);
    return {
      ...serialisee,
      message: sansParametresSql(serialisee.message) ?? "",
      stack: sansParametresSql(serialisee.stack) ?? "",
    };
  },
};

/** Configuration pino de l'API : niveau, champs masqués, sérialiseurs. */
export function configurerJournal(niveau: string): NonNullable<FastifyServerOptions["logger"]> {
  return { level: niveau, redact: CHAMPS_MASQUES, serializers: SERIALISEURS };
}
