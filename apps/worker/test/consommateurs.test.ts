import { describe, expect, it, vi } from "vitest";

import { lireConfig } from "../src/config.js";
import { consommateur, consommateurPlanifie, lireTache } from "../src/consommateurs.js";

import type { Executant, Journal } from "../src/consommateurs.js";

const VERSION = "v_01jfq8m4w6x2t9r3k5n7p00021";

function journal(): Journal & { erreurs: number } {
  const espion = { erreurs: 0, info: vi.fn(), error: vi.fn() };
  espion.error.mockImplementation(() => {
    espion.erreurs += 1;
  });
  return espion;
}

describe("consommateur de tâches", () => {
  it("passe la tâche au cas d'usage, en signalant si c'est la dernière tentative", async () => {
    const executer = vi.fn<Executant["executer"]>().mockResolvedValue();
    const traiter = consommateur("traiter-audio", { executer }, 3, journal());

    await traiter([
      { id: "1", data: { versionId: VERSION }, retryCount: 0 },
      { id: "2", data: { versionId: VERSION }, retryCount: 3 },
    ]);

    expect(executer.mock.calls).toEqual([
      [{ versionId: VERSION }, { derniere: false }],
      [{ versionId: VERSION }, { derniere: true }],
    ]);
  });

  it("écarte une tâche aux données invalides, sans la relancer", async () => {
    const executer = vi.fn<Executant["executer"]>().mockResolvedValue();
    const espion = journal();
    await consommateur(
      "traiter-audio",
      { executer },
      3,
      espion,
    )([{ id: "1", data: { versionId: "v_../../etc/passwd" }, retryCount: 0 }]);
    expect(executer).not.toHaveBeenCalled();
    expect(espion.erreurs).toBe(1);
  });

  it("laisse remonter l'erreur : pg-boss réessaiera", async () => {
    const executer = vi.fn<Executant["executer"]>().mockRejectedValue(new Error("ffmpeg"));
    await expect(
      consommateur(
        "traiter-audio",
        { executer },
        3,
        journal(),
      )([{ id: "1", data: { versionId: VERSION }, retryCount: 0 }]),
    ).rejects.toThrow("ffmpeg");
  });

  it.each([null, "texte", {}, { versionId: 42 }, { versionId: "so_01jfq8m4w6x2t9r3k5n7p00021" }])(
    "refuse les données %j",
    (donnees) => {
      expect(lireTache(donnees)).toBeNull();
    },
  );
});

describe("configuration du worker", () => {
  const ENVIRONNEMENT = {
    DATABASE_URL: "postgres://u:p@localhost:5432/base",
    S3_ENDPOINT: "http://stockage:9000",
    S3_BUCKET: "avant-premiere",
    S3_ACCESS_KEY: "cle-locale",
    S3_SECRET_KEY: "secret-local",
  };

  it("lit l'environnement avec des valeurs par défaut", () => {
    expect(lireConfig(ENVIRONNEMENT)).toMatchObject({
      concurrence: 2,
      stockage: { urlPublique: "http://stockage:9000", region: "us-east-1" },
    });
  });

  it("refuse une configuration incomplète", () => {
    expect(() => lireConfig({ ...ENVIRONNEMENT, S3_BUCKET: undefined })).toThrow(/S3_BUCKET/u);
  });
});

describe("tâche planifiée", () => {
  it("lance le cas d'usage et journalise le nombre d'éléments traités", async () => {
    const info = vi.fn();
    await consommateurPlanifie(
      "effacer-comptes-echus",
      { executer: () => Promise.resolve(2) },
      { info, error: vi.fn() },
    )();
    expect(info).toHaveBeenCalledWith(
      expect.objectContaining({ nom: "effacer-comptes-echus", traites: 2 }),
      "tâche planifiée terminée",
    );
  });
});
