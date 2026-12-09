import { defineConfig } from "drizzle-kit";

/**
 * Les migrations sont générées depuis le schéma (`pnpm migrations:generer`),
 * relues, puis versionnées dans drizzle/. Jamais de `push` hors du poste local.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/base/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
});
