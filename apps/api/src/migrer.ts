import { connecterBase, migrer } from "@avant-premiere/infra";

/** Applique les migrations SQL versionnées (packages/infra/drizzle) puis s'arrête. */
const url = process.env.DATABASE_URL;
if (url === undefined || url === "") throw new Error("DATABASE_URL manquante.");

const connexion = connecterBase({ url, connexionsMax: 1 });
try {
  await migrer(connexion.base);
  process.stdout.write("Migrations appliquées.\n");
} finally {
  await connexion.fermer();
}
