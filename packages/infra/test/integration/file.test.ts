import { TACHE_EXPORT, TACHES, TACHES_PLANIFIEES } from "@avant-premiere/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { fileDeTachesPgBoss } from "../../src/services/file-pg-boss.js";

import { demarrerBase } from "./base-de-test.js";

import type { FilePgBoss } from "../../src/services/file-pg-boss.js";
import type { BaseDeTest } from "./base-de-test.js";

let base: BaseDeTest;
let file: FilePgBoss;

beforeAll(async () => {
  base = await demarrerBase();
  file = fileDeTachesPgBoss(base.url);
});
afterAll(async () => {
  await file.arreter();
  await base.arreter();
});

describe("file de tâches pg-boss", () => {
  it("n'est pas joignable avant d'être démarrée", async () => {
    expect(await file.joignable()).toBe(false);
  });

  it("crée ses files, publie une tâche et n'en garde qu'une par version en attente", async () => {
    await file.demarrer();
    expect(await file.joignable()).toBe(true);

    await file.publier(TACHES.traiterAudio, { versionId: "v_00000000000000000000000001" });
    await file.publier(TACHES.traiterAudio, { versionId: "v_00000000000000000000000001" });

    const taches = await file.boss.fetch<{ versionId: string }>(TACHES.traiterAudio, {
      batchSize: 10,
    });
    expect(taches.map((tache) => tache.data)).toEqual([
      { versionId: "v_00000000000000000000000001" },
    ]);
  });

  it("publie la préparation d'un export dans sa propre file", async () => {
    await file.publierExport({ exportId: "x_00000000000000000000000001" });
    const taches = await file.boss.fetch<{ exportId: string }>(TACHE_EXPORT, { batchSize: 10 });
    expect(taches.map((tache) => tache.data)).toEqual([
      { exportId: "x_00000000000000000000000001" },
    ]);
  });

  it("planifie l'effacement nocturne des comptes échus et des exports expirés", async () => {
    for (const { nom, cron } of Object.values(TACHES_PLANIFIEES)) {
      const planifications = await file.boss.getSchedules(nom);
      expect(planifications).toMatchObject([{ name: nom, cron, timezone: "UTC" }]);
    }
  });
});
