import { defineConfig } from "vitest/config";

/**
 * Configuration Vitest partagée.
 *
 * Les seuils de couverture sont fixés par paquet (90 % pour le domaine et le worker,
 * 80 % pour les autres adaptateurs, 75 % pour le front) et sont bloquants.
 *
 * @param {{ seuil?: number, inclure?: string[], exclure?: string[] }} [options]
 */
export function definirConfigVitest(options = {}) {
  const { seuil = 80, inclure = ["src/**/*.ts"], exclure = [] } = options;
  return defineConfig({
    test: {
      include: ["src/**/*.test.ts", "test/**/*.test.ts"],
      environment: "node",
      restoreMocks: true,
      coverage: {
        provider: "v8",
        include: inclure,
        exclude: ["**/*.test.ts", "**/generated/**", ...exclure],
        reporter: ["text", "lcov", "json-summary"],
        thresholds: { lines: seuil, branches: seuil, functions: seuil, statements: seuil },
      },
    },
  });
}
