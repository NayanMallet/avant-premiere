import { readFile, writeFile } from "node:fs/promises";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { cheminTemporaire, fichierSurDisque } from "../../src/services/fichiers-temporaires.js";
import { HorlogeSysteme } from "../../src/services/horloge.js";
import { StockageS3 } from "../../src/services/stockage-s3.js";

import { demarrerStockage } from "./stockage-de-test.js";

import type { StockageDeTest } from "./stockage-de-test.js";

let stockage: StockageDeTest;
let s3: StockageS3;

beforeAll(async () => {
  stockage = await demarrerStockage();
  s3 = new StockageS3(stockage.options, new HorlogeSysteme());
});
afterAll(async () => {
  await stockage.arreter();
});

describe("stockage S3 (RustFS)", () => {
  it("dépose un fichier en flux, le relit et le signe pour 5 minutes", async () => {
    const chemin = cheminTemporaire();
    await writeFile(chemin, "RIFF....WAVEdonnees");
    const fichier = await fichierSurDisque(chemin);
    await s3.deposer("sons/so_1/versions/v_1/original", fichier, "audio/wav");
    await fichier.supprimer();

    const relu = await s3.telecharger("sons/so_1/versions/v_1/original");
    expect(await readFile(relu.reference, "utf8")).toBe("RIFF....WAVEdonnees");
    await relu.supprimer();

    const { url, expireLe } = await s3.urlSignee("sons/so_1/versions/v_1/original");
    expect(url).toContain("X-Amz-Expires=300");
    expect(expireLe.getTime() - Date.now()).toBeGreaterThan(290_000);
    const reponse = await fetch(url);
    expect(reponse.status).toBe(200);
    expect(reponse.headers.get("content-type")).toBe("audio/wav");
  });

  it("refuse une lecture sans signature : le bucket est privé", async () => {
    await s3.deposerOctets("sons/so_2/pochette", new Uint8Array([1, 2, 3]), "image/png");
    const { urlInterne, bucket } = stockage.options;
    const reponse = await fetch(`${urlInterne}/${bucket}/sons/so_2/pochette`);
    expect(reponse.status).toBe(403);
  });

  it("supprime tout un dossier, et seulement lui", async () => {
    await s3.deposerOctets("sons/so_3/a", new Uint8Array([1]), "application/octet-stream");
    await s3.deposerOctets(
      "sons/so_3/versions/v_9/b",
      new Uint8Array([1]),
      "application/octet-stream",
    );
    await s3.deposerOctets("sons/so_30/c", new Uint8Array([1]), "application/octet-stream");

    const mesures = await s3.mesurer("sons/so_3/");
    expect(mesures.map((objet) => objet.cle).sort()).toEqual([
      "sons/so_3/a",
      "sons/so_3/versions/v_9/b",
    ]);
    await expect(s3.mesurer("sons/so_inconnu/")).resolves.toEqual([]);

    await s3.supprimerDossier("sons/so_3/");

    await expect(s3.telecharger("sons/so_3/a")).rejects.toThrow();
    await expect(s3.telecharger("sons/so_3/versions/v_9/b")).rejects.toThrow();
    const reste = await s3.telecharger("sons/so_30/c");
    await reste.supprimer();
  });

  it("répond à la sonde quand le bucket existe", async () => {
    expect(await s3.joignable()).toBe(true);
    const absent = new StockageS3({ ...stockage.options, bucket: "absent" }, new HorlogeSysteme());
    expect(await absent.joignable()).toBe(false);
  });
});
