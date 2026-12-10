import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import { promisify } from "node:util";

import { FormatAudioNonSupporte } from "@avant-premiere/core";
import { z } from "zod";

import { cheminTemporaire, fichierSurDisque } from "./fichiers-temporaires.js";

import type { AnalyseurAudio, FichierLocal, TraitementAudio } from "@avant-premiere/core";

const executer = promisify(execFile);

/** ffprobe lit l'en-tête : quelques secondes suffisent, même pour 200 Mo. */
const DELAI_FFPROBE_MS = 15_000;
/** Conversion d'un son de 10 min en AAC : bien moins d'une minute ; marge pour les gros WAV. */
const DELAI_FFMPEG_MS = 5 * 60_000;
/** 24 h : la borne de DureeMs dans le contrat. */
const DUREE_MAX_MS = 86_400_000;
const MS_PAR_SECONDE = 1000;
/** Sortie de ffmpeg en PCM : 2 octets par échantillon mono ; 8 kHz × 24 h ≈ 1,4 Go, borné ici. */
const TAMPON_PCM_MAX_OCTETS = 256 * 1024 * 1024;
const OCTETS_PAR_ECHANTILLON = 2;

/**
 * Sortie de ffprobe validée avant usage (OWASP API10) : une durée absente,
 * négative ou démesurée veut dire un fichier qu'on ne sait pas lire.
 */
const sortieFfprobe = z.object({
  format: z.object({
    duration: z.coerce
      .number()
      .positive()
      .max(DUREE_MAX_MS / MS_PAR_SECONDE),
  }),
});

/**
 * Un outil absent ou non exécutable (ENOENT, EACCES) est une panne du serveur,
 * pas un fichier refusé : l'erreur remonte en 500 et dans les journaux au lieu
 * de passer pour un « format non supporté ».
 */
function estOutilIntrouvable(erreur: unknown): boolean {
  return (
    erreur instanceof Error &&
    "code" in erreur &&
    typeof erreur.code === "string" &&
    ["ENOENT", "EACCES"].includes(erreur.code)
  );
}

export class OutilAudioIntrouvable extends Error {
  constructor(readonly executable: string) {
    super(
      `${executable} est introuvable : installe ffmpeg (par exemple brew install ffmpeg ou apt install ffmpeg) et vérifie le PATH.`,
    );
    this.name = "OutilAudioIntrouvable";
  }
}

/** Lance `<outil> -version` : vrai si l'outil répond. Sert au démarrage et aux sondes. */
async function repond(executable: string): Promise<boolean> {
  try {
    await executer(executable, ["-version"], { timeout: DELAI_FFPROBE_MS });
    return true;
  } catch {
    return false;
  }
}

/** Arrête le démarrage d'un service si ffprobe ou ffmpeg manque, avec un message clair. */
export async function verifierOutilsAudio(executables = ["ffprobe", "ffmpeg"]): Promise<void> {
  for (const executable of executables) {
    if (!(await repond(executable))) throw new OutilAudioIntrouvable(executable);
  }
}

export class AnalyseurFfprobe implements AnalyseurAudio {
  constructor(private readonly executable = "ffprobe") {}

  async dureeMs(fichier: FichierLocal): Promise<number> {
    let sortie: string;
    try {
      ({ stdout: sortie } = await executer(
        this.executable,
        ["-v", "error", "-show_entries", "format=duration", "-of", "json", fichier.reference],
        { timeout: DELAI_FFPROBE_MS, maxBuffer: 64 * 1024 },
      ));
    } catch (erreur) {
      if (estOutilIntrouvable(erreur)) throw new OutilAudioIntrouvable(this.executable);
      throw new FormatAudioNonSupporte();
    }
    const lu = sortieFfprobe.safeParse(JSON.parse(sortie));
    if (!lu.success) throw new FormatAudioNonSupporte();
    return Math.round(lu.data.format.duration * MS_PAR_SECONDE);
  }
}

/**
 * ffmpeg : copie d'écoute AAC 256 kb/s dans un M4A lisible dès les premiers
 * octets (faststart), sans normalisation ni traitement du mix (ADR 0013).
 */
export class TraitementFfmpeg implements TraitementAudio {
  constructor(private readonly executable = "ffmpeg") {}

  async convertirPourEcoute(source: FichierLocal): Promise<FichierLocal> {
    const destination = cheminTemporaire(".m4a");
    try {
      await executer(
        this.executable,
        [
          ...["-nostdin", "-v", "error", "-y", "-i", source.reference],
          ...["-vn", "-map_metadata", "-1", "-c:a", "aac", "-b:a", "256k"],
          ...["-movflags", "+faststart", destination],
        ],
        { timeout: DELAI_FFMPEG_MS },
      );
      return await fichierSurDisque(destination);
    } catch (erreur) {
      await rm(destination, { force: true });
      throw erreur;
    }
  }

  async echantillonsMono(source: FichierLocal, frequence: number): Promise<Int16Array> {
    const { stdout } = await executer(
      this.executable,
      [
        ...["-nostdin", "-v", "error", "-i", source.reference],
        ...["-ac", "1", "-ar", String(frequence), "-f", "s16le", "-"],
      ],
      { timeout: DELAI_FFMPEG_MS, encoding: "buffer", maxBuffer: TAMPON_PCM_MAX_OCTETS },
    );
    const octets = new Uint8Array(stdout);
    const pairs = octets.length - (octets.length % OCTETS_PAR_ECHANTILLON);
    // Copie alignée : un Int16Array exige un décalage pair dans son tampon.
    return new Int16Array(octets.slice(0, pairs).buffer);
  }
}
