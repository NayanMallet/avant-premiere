import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { open, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

import { FichierTropLourd, TAILLE_ENTETE } from "@avant-premiere/core";

import type { FichierLocal, ReceptionFichiers } from "@avant-premiere/core";

/** Un chemin neuf dans le dossier temporaire (tmpfs dans le conteneur). */
export function cheminTemporaire(extension = ""): string {
  return join(tmpdir(), `avant-premiere-${randomUUID()}${extension}`);
}

async function lireEntete(chemin: string): Promise<Uint8Array> {
  const fichier = await open(chemin, "r");
  try {
    const tampon = Buffer.alloc(TAILLE_ENTETE);
    const { bytesRead } = await fichier.read(tampon, 0, TAILLE_ENTETE, 0);
    return new Uint8Array(tampon.subarray(0, bytesRead));
  } finally {
    await fichier.close();
  }
}

/** Un fichier déjà écrit sur le disque, vu comme un FichierLocal du cœur. */
export async function fichierSurDisque(chemin: string): Promise<FichierLocal> {
  const [{ size }, entete] = await Promise.all([stat(chemin), lireEntete(chemin)]);
  return {
    reference: chemin,
    taille: size,
    entete,
    supprimer: () => rm(chemin, { force: true }),
  };
}

/** Compte les octets du flux et l'interrompt dès que la limite est franchie. */
function compteur(tailleMax: number): Transform {
  let total = 0;
  return new Transform({
    transform(morceau: Buffer, _encodage, suite) {
      total += morceau.length;
      if (total > tailleMax) {
        suite(new FichierTropLourd(tailleMax));
        return;
      }
      suite(null, morceau);
    },
  });
}

/**
 * Réception en flux : le corps de la requête va sur le disque morceau par
 * morceau, jamais entier en mémoire. Au-delà de la limite, le flux est coupé
 * et le fichier partiel supprimé.
 */
export class ReceptionSurDisque implements ReceptionFichiers {
  async recevoir(
    contenu: AsyncIterable<Uint8Array>,
    tailleMaxOctets: number,
  ): Promise<FichierLocal> {
    const chemin = cheminTemporaire();
    try {
      await pipeline(contenu, compteur(tailleMaxOctets), createWriteStream(chemin));
      return await fichierSurDisque(chemin);
    } catch (erreur) {
      await rm(chemin, { force: true });
      throw erreur;
    }
  }
}
