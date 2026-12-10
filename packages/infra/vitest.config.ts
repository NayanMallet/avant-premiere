import { definirConfigVitest } from "@avant-premiere/tooling/vitest";
import { defineConfig, mergeConfig } from "vitest/config";

/**
 * Tests unitaires : les services sans dépendance externe. Ceux qui parlent à
 * PostgreSQL, au stockage S3 ou à ffmpeg sont des tests d'intégration
 * (`pnpm test:integration`, Docker et ffmpeg requis).
 */
export default mergeConfig(
  definirConfigVitest({
    seuil: 80,
    inclure: ["src/services/**/*.ts"],
    exclure: [
      "src/services/audio-ffmpeg.ts",
      "src/services/stockage-s3.ts",
      "src/services/file-pg-boss.ts",
    ],
  }),
  defineConfig({ test: { exclude: ["test/integration/**", "node_modules/**"] } }),
);
