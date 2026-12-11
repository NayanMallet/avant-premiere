import { crc32, deflateRawSync } from "node:zlib";

import type { Archiveur, FichierArchive, Horloge } from "@avant-premiere/core";

const SIGNATURE_LOCALE = 0x04034b50;
const SIGNATURE_CENTRALE = 0x02014b50;
const SIGNATURE_FIN = 0x06054b50;
const VERSION = 20;
/** Bit 11 : les noms sont en UTF-8. */
const DRAPEAU_UTF8 = 0x0800;
const METHODE_DEFLATE = 8;

/** Date et heure au format MS-DOS, en temps local de l'archive (UTC ici). */
function dateDos(date: Date): { heure: number; jour: number } {
  return {
    heure: (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1),
    jour:
      ((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate(),
  };
}

interface Entree {
  readonly nom: Buffer;
  readonly compresse: Buffer;
  readonly taille: number;
  readonly crc: number;
  readonly position: number;
}

function enteteLocal(entree: Entree, heure: number, jour: number): Buffer {
  const entete = Buffer.alloc(30);
  entete.writeUInt32LE(SIGNATURE_LOCALE, 0);
  entete.writeUInt16LE(VERSION, 4);
  entete.writeUInt16LE(DRAPEAU_UTF8, 6);
  entete.writeUInt16LE(METHODE_DEFLATE, 8);
  entete.writeUInt16LE(heure, 10);
  entete.writeUInt16LE(jour, 12);
  entete.writeUInt32LE(entree.crc, 14);
  entete.writeUInt32LE(entree.compresse.length, 18);
  entete.writeUInt32LE(entree.taille, 22);
  entete.writeUInt16LE(entree.nom.length, 26);
  return Buffer.concat([entete, entree.nom]);
}

function enteteCentral(entree: Entree, heure: number, jour: number): Buffer {
  const entete = Buffer.alloc(46);
  entete.writeUInt32LE(SIGNATURE_CENTRALE, 0);
  entete.writeUInt16LE(VERSION, 4);
  entete.writeUInt16LE(VERSION, 6);
  entete.writeUInt16LE(DRAPEAU_UTF8, 8);
  entete.writeUInt16LE(METHODE_DEFLATE, 10);
  entete.writeUInt16LE(heure, 12);
  entete.writeUInt16LE(jour, 14);
  entete.writeUInt32LE(entree.crc, 16);
  entete.writeUInt32LE(entree.compresse.length, 20);
  entete.writeUInt32LE(entree.taille, 24);
  entete.writeUInt16LE(entree.nom.length, 28);
  entete.writeUInt32LE(entree.position, 42);
  return Buffer.concat([entete, entree.nom]);
}

/**
 * Archive ZIP (deflate) écrite à la main : l'export ne contient que quelques
 * fichiers JSON (sous 4 Go, sans ZIP64), une dépendance de plus n'apporterait
 * rien. Les noms sont en UTF-8, l'horodatage est celui de la préparation.
 */
export class ArchiveurZip implements Archiveur {
  constructor(private readonly horloge: Horloge) {}

  zipper(fichiers: readonly FichierArchive[]): Promise<Uint8Array> {
    const { heure, jour } = dateDos(this.horloge.maintenant());
    const locaux: Buffer[] = [];
    const entrees: Entree[] = [];
    let position = 0;
    for (const fichier of fichiers) {
      const entree: Entree = {
        nom: Buffer.from(fichier.nom, "utf8"),
        compresse: deflateRawSync(fichier.contenu),
        taille: fichier.contenu.length,
        crc: crc32(fichier.contenu),
        position,
      };
      const local = Buffer.concat([enteteLocal(entree, heure, jour), entree.compresse]);
      locaux.push(local);
      entrees.push(entree);
      position += local.length;
    }
    const central = Buffer.concat(entrees.map((entree) => enteteCentral(entree, heure, jour)));
    const fin = Buffer.alloc(22);
    fin.writeUInt32LE(SIGNATURE_FIN, 0);
    fin.writeUInt16LE(entrees.length, 8);
    fin.writeUInt16LE(entrees.length, 10);
    fin.writeUInt32LE(central.length, 12);
    fin.writeUInt32LE(position, 16);
    return Promise.resolve(new Uint8Array(Buffer.concat([...locaux, central, fin])));
  }
}
