import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

import { schema } from "./schema.js";

import type { NodePgDatabase, NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import type { PgDatabase } from "drizzle-orm/pg-core";

type Schema = typeof schema;
export type Base = NodePgDatabase<Schema>;
/** La base, ou une transaction en cours : les dépôts acceptent les deux. */
export type Executeur = PgDatabase<NodePgQueryResultHKT, Schema>;

export interface ConnexionBase {
  readonly base: Base;
  /** Vrai si la base répond (sonde /sante/pret). */
  joignable(): Promise<boolean>;
  fermer(): Promise<void>;
}

export interface OptionsBase {
  readonly url: string;
  readonly connexionsMax?: number;
}

const CONNEXIONS_MAX_PAR_DEFAUT = 10;
/** Une requête qui dépasse ce délai est annulée par PostgreSQL (OWASP API4). */
const DELAI_REQUETE_MAX_MS = 10_000;

function ignorerErreurAuRepos(): void {
  // Rien à faire : voir connecterBase.
}

export function connecterBase(options: OptionsBase): ConnexionBase {
  const pool = new pg.Pool({
    connectionString: options.url,
    max: options.connexionsMax ?? CONNEXIONS_MAX_PAR_DEFAUT,
    statement_timeout: DELAI_REQUETE_MAX_MS,
  });
  // Une connexion au repos coupée par le serveur (redémarrage, arrêt : 57P01) émet « error » sur
  // le pool ; sans écouteur, Node arrête le processus. pg l'écarte déjà et en ouvre une neuve à la
  // requête suivante ; la sonde /v1/sante/pret signale la base injoignable entre-temps.
  pool.on("error", ignorerErreurAuRepos);
  const base = drizzle({ client: pool, schema, casing: "snake_case" });
  return {
    base,
    async joignable() {
      try {
        await pool.query("select 1");
        return true;
      } catch {
        return false;
      }
    },
    fermer: () => pool.end(),
  };
}

const DOSSIER_MIGRATIONS = new URL("../../drizzle", import.meta.url).pathname;

/** Applique les migrations SQL versionnées dans drizzle/, dans l'ordre. */
export async function migrer(base: Base): Promise<void> {
  await migrate(base, { migrationsFolder: DOSSIER_MIGRATIONS });
}
