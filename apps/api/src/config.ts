import { z } from "zod";

const listeOrigines = z
  .string()
  .min(1)
  .transform((valeur) => valeur.split(",").map((origine) => origine.trim()))
  .pipe(z.array(z.url()).min(1));

/**
 * Configuration de l'API, lue dans l'environnement et validée au démarrage :
 * une valeur manquante ou fausse arrête le processus avant qu'il serve.
 */
const schemaConfig = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  API_HOTE: z.string().default("0.0.0.0"),
  DATABASE_URL: z.url(),
  API_ORIGINES_AUTORISEES: listeOrigines,
  WEB_URL: z.url(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
  EMAIL_EXPEDITEUR: z.string().min(3),
  S3_ENDPOINT: z.url(),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export interface Config {
  readonly environnement: "development" | "test" | "production";
  readonly port: number;
  readonly hote: string;
  readonly urlBase: string;
  readonly originesAutorisees: readonly string[];
  readonly urlWeb: string;
  readonly smtp: { readonly hote: string; readonly port: number; readonly expediteur: string };
  readonly urlStockage: string;
  readonly niveauJournal: string;
}

export function lireConfig(environnement: Record<string, string | undefined>): Config {
  const resultat = schemaConfig.safeParse(environnement);
  if (!resultat.success) {
    throw new Error(`Configuration invalide :\n${z.prettifyError(resultat.error)}`);
  }
  const valeurs = resultat.data;
  return {
    environnement: valeurs.NODE_ENV,
    port: valeurs.API_PORT,
    hote: valeurs.API_HOTE,
    urlBase: valeurs.DATABASE_URL,
    originesAutorisees: valeurs.API_ORIGINES_AUTORISEES,
    urlWeb: valeurs.WEB_URL,
    smtp: {
      hote: valeurs.SMTP_HOST,
      port: valeurs.SMTP_PORT,
      expediteur: valeurs.EMAIL_EXPEDITEUR,
    },
    urlStockage: valeurs.S3_ENDPOINT,
    niveauJournal: valeurs.LOG_LEVEL,
  };
}
