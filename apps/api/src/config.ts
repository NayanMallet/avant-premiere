import { z } from "zod";

import type { OptionsStockage } from "@avant-premiere/infra";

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
  /** Adresse du stockage vue du navigateur (URL signées) ; par défaut S3_ENDPOINT. */
  S3_URL_PUBLIQUE: z.url().optional(),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_BUCKET: z.string().min(3),
  S3_ACCESS_KEY: z.string().min(3),
  S3_SECRET_KEY: z.string().min(8),
  /** 32 octets en base64 (AES-256-GCM) : obligatoire en production, ADR 0014. */
  CLE_CHIFFREMENT_JETONS: z
    .string()
    .optional()
    .transform((valeur) => (valeur === undefined || valeur.trim() === "" ? undefined : valeur))
    .pipe(
      z
        .base64()
        .refine((cle) => Buffer.from(cle, "base64").length === OCTETS_CLE, {
          error: "32 octets en base64 attendus.",
        })
        .optional(),
    ),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  /**
   * « fuzzing » lève les limites de débit pour le fuzzing du contrat (M7,
   * ADR 0029) ; jamais accepté en production.
   */
  API_LIMITES_DEBIT: z.enum(["normales", "fuzzing"]).default("normales"),
});

const OCTETS_CLE = 32;

/**
 * Clé de développement, publique : elle évite de configurer une clé pour
 * essayer le projet, et n'est jamais acceptée en production.
 */
const CLE_DE_DEVELOPPEMENT = Buffer.alloc(OCTETS_CLE, "avant-premiere").toString("base64");

export interface Config {
  readonly environnement: "development" | "test" | "production";
  readonly port: number;
  readonly hote: string;
  readonly urlBase: string;
  readonly originesAutorisees: readonly string[];
  readonly urlWeb: string;
  readonly smtp: { readonly hote: string; readonly port: number; readonly expediteur: string };
  readonly stockage: OptionsStockage;
  readonly niveauJournal: string;
  readonly cleChiffrementJetons: string;
  readonly limitesDebit: "normales" | "fuzzing";
}

export function lireConfig(environnement: Record<string, string | undefined>): Config {
  const resultat = schemaConfig.safeParse(environnement);
  if (!resultat.success) {
    throw new Error(`Configuration invalide :\n${z.prettifyError(resultat.error)}`);
  }
  const valeurs = resultat.data;
  const cle = valeurs.CLE_CHIFFREMENT_JETONS;
  if (cle === undefined && valeurs.NODE_ENV === "production") {
    throw new Error(
      "Configuration invalide :\n✖ CLE_CHIFFREMENT_JETONS est obligatoire en production.",
    );
  }
  if (valeurs.API_LIMITES_DEBIT === "fuzzing" && valeurs.NODE_ENV === "production") {
    throw new Error(
      "Configuration invalide :\n✖ API_LIMITES_DEBIT=fuzzing est refusé en production.",
    );
  }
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
    stockage: {
      urlInterne: valeurs.S3_ENDPOINT,
      urlPublique: valeurs.S3_URL_PUBLIQUE ?? valeurs.S3_ENDPOINT,
      region: valeurs.S3_REGION,
      bucket: valeurs.S3_BUCKET,
      cleAcces: valeurs.S3_ACCESS_KEY,
      cleSecrete: valeurs.S3_SECRET_KEY,
    },
    niveauJournal: valeurs.LOG_LEVEL,
    cleChiffrementJetons: cle ?? CLE_DE_DEVELOPPEMENT,
    limitesDebit: valeurs.API_LIMITES_DEBIT,
  };
}
