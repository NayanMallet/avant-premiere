import { definirConfigVitest } from "@avant-premiere/tooling/vitest";
import { defineConfig, mergeConfig } from "vitest/config";

/**
 * Tests d'intégration : les dépôts sur un vrai PostgreSQL, le stockage sur un
 * vrai RustFS (Testcontainers, Docker requis) et l'audio sur un vrai ffmpeg.
 * Lancés par `pnpm test:integration`.
 */
export default mergeConfig(
  definirConfigVitest({
    seuil: 80,
    inclure: [
      "src/base/**/*.ts",
      "src/depots/**/*.ts",
      "src/services/audio-ffmpeg.ts",
      "src/services/stockage-s3.ts",
      "src/services/file-pg-boss.ts",
    ],
  }),
  defineConfig({
    test: {
      include: ["test/integration/**/*.test.ts"],
      testTimeout: 30_000,
      hookTimeout: 120_000,
    },
  }),
);
