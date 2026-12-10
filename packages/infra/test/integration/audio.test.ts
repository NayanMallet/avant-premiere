import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { FormatAudioNonSupporte } from "@avant-premiere/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  AnalyseurFfprobe,
  OutilAudioIntrouvable,
  TraitementFfmpeg,
  verifierOutilsAudio,
} from "../../src/services/audio-ffmpeg.js";
import { cheminTemporaire, fichierSurDisque } from "../../src/services/fichiers-temporaires.js";

import type { FichierLocal } from "@avant-premiere/core";

const executer = promisify(execFile);

/** Une sinusoïde de la durée voulue, générée par ffmpeg : aucun vrai son dans le dépôt. */
async function sinusoide(secondes: number, extension: string): Promise<FichierLocal> {
  const chemin = cheminTemporaire(extension);
  await executer("ffmpeg", [
    ...["-v", "error", "-f", "lavfi", "-i", `sine=frequency=440:duration=${String(secondes)}`],
    chemin,
  ]);
  return fichierSurDisque(chemin);
}

let wav: FichierLocal;
let flac: FichierLocal;
beforeAll(async () => {
  [wav, flac] = await Promise.all([sinusoide(3, ".wav"), sinusoide(2, ".flac")]);
});
afterAll(async () => {
  await Promise.all([wav.supprimer(), flac.supprimer()]);
});

describe("ffprobe", () => {
  const analyseur = new AnalyseurFfprobe();

  it("lit la durée d'un WAV et d'un FLAC en millisecondes", async () => {
    expect(await analyseur.dureeMs(wav)).toBe(3000);
    expect(await analyseur.dureeMs(flac)).toBe(2000);
  });

  it("refuse un fichier qu'il ne sait pas décoder (415)", async () => {
    const chemin = cheminTemporaire(".wav");
    const { writeFile } = await import("node:fs/promises");
    await writeFile(chemin, "RIFF....WAVE mais rien derrière");
    const faux = await fichierSurDisque(chemin);
    await expect(analyseur.dureeMs(faux)).rejects.toThrow(FormatAudioNonSupporte);
    await faux.supprimer();
  });

  it("refuse une sortie de ffprobe inattendue (OWASP API10)", async () => {
    const analyseurBavard = new AnalyseurFfprobe("echo");
    await expect(analyseurBavard.dureeMs(wav)).rejects.toThrow();
  });
});

describe("ffmpeg", () => {
  const traitement = new TraitementFfmpeg();

  it("produit une copie d'écoute AAC dans un M4A de même durée", async () => {
    const ecoute = await traitement.convertirPourEcoute(wav);
    expect(new TextDecoder().decode(ecoute.entete.slice(4, 8))).toBe("ftyp");
    expect(Math.abs((await new AnalyseurFfprobe().dureeMs(ecoute)) - 3000)).toBeLessThan(100);
    await ecoute.supprimer();
  });

  it("échoue proprement sur un fichier illisible", async () => {
    const chemin = cheminTemporaire();
    const { writeFile } = await import("node:fs/promises");
    await writeFile(chemin, "pas du son");
    const faux = await fichierSurDisque(chemin);
    await expect(traitement.convertirPourEcoute(faux)).rejects.toThrow();
    await faux.supprimer();
  });

  it("décode en PCM mono 16 bits à la fréquence demandée", async () => {
    const echantillons = await traitement.echantillonsMono(wav, 8000);
    expect(echantillons.length).toBe(24_000);
    expect(Math.max(...echantillons)).toBeGreaterThan(1000);
  });
});

describe("outils audio absents", () => {
  it("signale ffprobe introuvable au lieu d'accuser le fichier", async () => {
    const analyseur = new AnalyseurFfprobe("ffprobe-introuvable");
    await expect(analyseur.dureeMs(wav)).rejects.toBeInstanceOf(OutilAudioIntrouvable);
  });

  it("refuse le démarrage quand un outil manque, accepte quand tout répond", async () => {
    await expect(verifierOutilsAudio(["ffmpeg-introuvable"])).rejects.toThrow(
      /brew install ffmpeg/,
    );
    await expect(verifierOutilsAudio()).resolves.toBeUndefined();
  });
});
