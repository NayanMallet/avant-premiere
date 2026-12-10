import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";

import { connecterBase, migrer } from "../../src/base/client.js";

import type { ConnexionBase } from "../../src/base/client.js";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";

/** Même image que deploy/docker-compose.yml. */
const IMAGE_POSTGRES = "postgres:18.7-alpine";

export interface BaseDeTest {
  readonly connexion: ConnexionBase;
  readonly url: string;
  vider(): Promise<void>;
  arreter(): Promise<void>;
}

/** Un PostgreSQL jetable, migré avec les vraies migrations versionnées. */
export async function demarrerBase(): Promise<BaseDeTest> {
  const conteneur: StartedPostgreSqlContainer = await new PostgreSqlContainer(
    IMAGE_POSTGRES,
  ).start();
  const connexion = connecterBase({ url: conteneur.getConnectionUri() });
  await migrer(connexion.base);
  return {
    connexion,
    url: conteneur.getConnectionUri(),
    async vider() {
      await connexion.base.execute(
        sql`truncate table sons_du_projet, projets, votes, options_sondage, sondages, commentaires, segments_ecoute, ecoutes, demandes_lien, versions, sons, artistes, invites, partages, liens_connexion, sessions, comptes cascade`,
      );
    },
    async arreter() {
      await connexion.fermer();
      await conteneur.stop();
    },
  };
}
