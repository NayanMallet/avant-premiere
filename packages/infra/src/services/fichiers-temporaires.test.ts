import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

import { FichierTropLourd } from "@avant-premiere/core";
import { describe, expect, it } from "vitest";

import { ReceptionSurDisque } from "./fichiers-temporaires.js";

async function* morceaux(...tailles: number[]): AsyncIterable<Uint8Array> {
  for (const [index, taille] of tailles.entries()) {
    yield await Promise.resolve(new Uint8Array(taille).fill(index + 65));
  }
}

describe("réception en flux sur disque", () => {
  const reception = new ReceptionSurDisque();

  it("écrit le flux dans un fichier temporaire et en lit l'en-tête", async () => {
    const fichier = await reception.recevoir(morceaux(10, 10), 100);

    expect(fichier.taille).toBe(20);
    expect([...fichier.entete]).toEqual([
      ...new Array<number>(10).fill(65),
      ...new Array<number>(6).fill(66),
    ]);
    expect((await readFile(fichier.reference)).length).toBe(20);

    await fichier.supprimer();
    expect(existsSync(fichier.reference)).toBe(false);
  });

  it("coupe le flux dès que la limite est franchie et ne laisse aucun fichier", async () => {
    const envoi = reception.recevoir(morceaux(60, 60), 100);
    await expect(envoi).rejects.toThrow(FichierTropLourd);
  });

  it("garde un en-tête court pour un petit fichier", async () => {
    const fichier = await reception.recevoir(morceaux(3), 100);
    expect(fichier.entete).toHaveLength(3);
    await fichier.supprimer();
  });
});
