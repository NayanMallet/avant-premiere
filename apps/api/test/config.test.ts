import { describe, expect, it } from "vitest";

import { lireConfig } from "../src/config.js";

const ENVIRONNEMENT = {
  DATABASE_URL: "postgres://u:p@localhost:5432/base",
  API_ORIGINES_AUTORISEES: "http://localhost:5173, https://app.example",
  WEB_URL: "http://localhost:5173",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  EMAIL_EXPEDITEUR: "Avant-première <bonjour@avant-premiere.example>",
  S3_ENDPOINT: "http://localhost:9000",
};

describe("configuration", () => {
  it("lit l'environnement, avec des valeurs par défaut sûres", () => {
    const config = lireConfig(ENVIRONNEMENT);

    expect(config).toMatchObject({
      environnement: "development",
      port: 3000,
      originesAutorisees: ["http://localhost:5173", "https://app.example"],
      smtp: { hote: "localhost", port: 1025 },
    });
  });

  it("refuse de démarrer sur une configuration incomplète ou fausse", () => {
    expect(() => lireConfig({ ...ENVIRONNEMENT, DATABASE_URL: undefined })).toThrow(
      /Configuration invalide/u,
    );
    expect(() => lireConfig({ ...ENVIRONNEMENT, API_ORIGINES_AUTORISEES: "pas une url" })).toThrow(
      /API_ORIGINES_AUTORISEES/u,
    );
  });
});
