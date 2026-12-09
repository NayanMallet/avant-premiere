import { fileURLToPath } from "node:url";

import { definirConfigVitest } from "@avant-premiere/tooling/vitest";
import vue from "@vitejs/plugin-vue";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  definirConfigVitest({
    seuil: 70,
    inclure: ["src/**/*.{ts,vue}"],
    // Point d'entrée : du câblage, couvert par les parcours de bout en bout.
    exclure: ["src/app/main.ts"],
  }),
  defineConfig({
    plugins: [vue()],
    resolve: { alias: { "@": fileURLToPath(new URL("src", import.meta.url)) } },
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.ts", "test/**/*.test.ts"],
      setupFiles: ["test/preparation.ts"],
    },
  }),
);
