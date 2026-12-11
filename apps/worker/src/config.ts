import { z } from "zod";

import type { OptionsSmtp, OptionsStockage } from "@avant-premiere/infra";

/** Configuration du worker, validée au démarrage comme celle de l'API. */
const schemaConfig = z.object({
  DATABASE_URL: z.url(),
  /** Le worker écrit aussi des e-mails (export prêt, ligne 17) qui citent l'application web. */
  WEB_URL: z.url(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
  EMAIL_EXPEDITEUR: z.string().min(3),
  S3_ENDPOINT: z.url(),
  S3_URL_PUBLIQUE: z.url().optional(),
  S3_REGION: z.string().min(1).default("us-east-1"),
  S3_BUCKET: z.string().min(3),
  S3_ACCESS_KEY: z.string().min(3),
  S3_SECRET_KEY: z.string().min(8),
  /** Tâches traitées en parallèle par file : ffmpeg occupe un cœur chacune. */
  WORKER_CONCURRENCE: z.coerce.number().int().min(1).max(16).default(2),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export interface ConfigWorker {
  readonly urlBase: string;
  readonly urlWeb: string;
  readonly smtp: OptionsSmtp;
  readonly stockage: OptionsStockage;
  readonly concurrence: number;
  readonly niveauJournal: string;
}

export function lireConfig(environnement: Record<string, string | undefined>): ConfigWorker {
  const resultat = schemaConfig.safeParse(environnement);
  if (!resultat.success) {
    throw new Error(`Configuration invalide :\n${z.prettifyError(resultat.error)}`);
  }
  const valeurs = resultat.data;
  return {
    urlBase: valeurs.DATABASE_URL,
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
    concurrence: valeurs.WORKER_CONCURRENCE,
    niveauJournal: valeurs.LOG_LEVEL,
  };
}
