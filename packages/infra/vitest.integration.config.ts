import { definirConfigVitest } from "@avant-premiere/tooling/vitest";
import { defineConfig, mergeConfig } from "vitest/config";

/**
 * Tests d'intégration : les dépôts sur un vrai PostgreSQL lancé par
 * Testcontainers (Docker requis). Lancés par `pnpm test:integration`.
 */
export default mergeConfig(
  definirConfigVitest({ seuil: 80, inclure: ["src/base/**/*.ts", "src/depots/**/*.ts"] }),
  defineConfig({
    test: {
      include: ["test/integration/**/*.test.ts"],
      testTimeout: 30_000,
      hookTimeout: 120_000,
    },
  }),
);
