import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

/** Adresse de l'API en développement ; le serveur de Vite la sert sous /v1, à la même origine. */
const API = process.env.VITE_API_PROXY ?? "http://localhost:3000";

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("src", import.meta.url)) } },
  server: {
    port: 5173,
    strictPort: true,
    // Même origine pour le front et l'API : les cookies SameSite=Lax suivent sans CORS.
    proxy: { "/v1": { target: API, changeOrigin: false } },
  },
  build: { target: "es2024", sourcemap: true },
});
