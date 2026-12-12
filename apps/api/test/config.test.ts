import { describe, expect, it } from "vitest";

import { lireConfig } from "../src/config.js";

const ENVIRONNEMENT = {
  DATABASE_URL: "postgres://u:p@localhost:5432/base",
  API_ORIGINES_AUTORISEES: "http://localhost:5173, https://app.example",
  WEB_URL: "http://localhost:5173",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  EMAIL_EXPEDITEUR: "Avant-première <bonjour@avant-premiere.example>",
  S3_ENDPOINT: "http://stockage:9000",
  S3_BUCKET: "avant-premiere",
  S3_ACCESS_KEY: "cle-locale",
  S3_SECRET_KEY: "secret-local",
};

describe("configuration", () => {
  it("lit l'environnement, avec des valeurs par défaut sûres", () => {
    const config = lireConfig(ENVIRONNEMENT);

    expect(config).toMatchObject({
      environnement: "development",
      port: 3000,
      originesAutorisees: ["http://localhost:5173", "https://app.example"],
      smtp: { hote: "localhost", port: 1025 },
      stockage: {
        urlInterne: "http://stockage:9000",
        urlPublique: "http://stockage:9000",
        region: "us-east-1",
        bucket: "avant-premiere",
      },
    });
  });

  it("signe les URL de lecture avec l'adresse publique du stockage", () => {
    const config = lireConfig({ ...ENVIRONNEMENT, S3_URL_PUBLIQUE: "http://localhost:9000" });
    expect(config.stockage.urlPublique).toBe("http://localhost:9000");
  });

  it("refuse de démarrer sur une configuration incomplète ou fausse", () => {
    expect(() => lireConfig({ ...ENVIRONNEMENT, DATABASE_URL: undefined })).toThrow(
      /Configuration invalide/u,
    );
    expect(() => lireConfig({ ...ENVIRONNEMENT, API_ORIGINES_AUTORISEES: "pas une url" })).toThrow(
      /API_ORIGINES_AUTORISEES/u,
    );
  });

  it("chiffre les jetons avec la clé fournie, ou une clé de développement hors production", () => {
    const cle = Buffer.alloc(32, 1).toString("base64");
    expect(lireConfig({ ...ENVIRONNEMENT, CLE_CHIFFREMENT_JETONS: cle }).cleChiffrementJetons).toBe(
      cle,
    );
    const developpement = lireConfig({ ...ENVIRONNEMENT, CLE_CHIFFREMENT_JETONS: "" });
    expect(Buffer.from(developpement.cleChiffrementJetons, "base64")).toHaveLength(32);
  });

  it("exige une vraie clé de 32 octets, et toujours en production", () => {
    expect(() => lireConfig({ ...ENVIRONNEMENT, CLE_CHIFFREMENT_JETONS: "Y291cnRl" })).toThrow(
      /32 octets/u,
    );
    expect(() => lireConfig({ ...ENVIRONNEMENT, NODE_ENV: "production" })).toThrow(
      /CLE_CHIFFREMENT_JETONS/u,
    );
  });

  it("lève les limites de débit pour le fuzzing, jamais en production (ADR 0029)", () => {
    expect(lireConfig(ENVIRONNEMENT).limitesDebit).toBe("normales");
    expect(lireConfig({ ...ENVIRONNEMENT, API_LIMITES_DEBIT: "fuzzing" }).limitesDebit).toBe(
      "fuzzing",
    );
    expect(() =>
      lireConfig({
        ...ENVIRONNEMENT,
        NODE_ENV: "production",
        CLE_CHIFFREMENT_JETONS: Buffer.alloc(32, 1).toString("base64"),
        API_LIMITES_DEBIT: "fuzzing",
      }),
    ).toThrow(/API_LIMITES_DEBIT/u);
  });
});
