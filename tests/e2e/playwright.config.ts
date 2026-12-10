import { defineConfig, devices } from "@playwright/test";

/**
 * Parcours de bout en bout : l'API, le worker et le front tournent sur le
 * poste (ou le runner), contre le compose de développement (PostgreSQL,
 * RustFS, Mailpit) déjà démarré et migré. Voir tests/e2e/README.md.
 */
const URL_WEB = "http://localhost:5173";
const ENV = "--env-file-if-exists=../../.env";
const chromium = process.env.CHEMIN_CHROMIUM;

export default defineConfig({
  testDir: "specs",
  // Le worker n'écoute aucun port : il est lancé (et arrêté) par la préparation globale.
  globalSetup: "./preparation.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: process.env.CI !== undefined,
  retries: process.env.CI === undefined ? 0 : 1,
  reporter: process.env.CI === undefined ? "list" : [["list"], ["html", { open: "never" }]],
  timeout: 60_000,
  use: {
    baseURL: URL_WEB,
    trace: "off",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(chromium === undefined ? {} : { launchOptions: { executablePath: chromium } }),
      },
    },
  ],
  webServer: [
    {
      command: `pnpm --dir ../../apps/api exec tsx ${ENV} src/serveur.ts`,
      url: "http://localhost:3000/v1/sante/pret",
      reuseExistingServer: process.env.CI === undefined,
      timeout: 60_000,
    },
    {
      command: "pnpm --dir ../../apps/web exec vite --port 5173 --strictPort",
      url: URL_WEB,
      reuseExistingServer: process.env.CI === undefined,
      timeout: 60_000,
    },
  ],
});
