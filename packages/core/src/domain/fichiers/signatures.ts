/**
 * Reconnaissance d'un fichier par sa signature binaire (« nombre magique »),
 * pas par son Content-Type ni son extension, que le client choisit librement
 * (OWASP API10 : ne pas croire une entrée sur parole).
 */

export const FORMATS_AUDIO = ["wav", "mp3", "flac", "aiff"] as const;
export type FormatAudio = (typeof FORMATS_AUDIO)[number];

export const FORMATS_IMAGE = ["jpeg", "png"] as const;
export type FormatImage = (typeof FORMATS_IMAGE)[number];

/** Octets lus en tête de fichier : assez pour toutes les signatures ci-dessous. */
export const TAILLE_ENTETE = 16;

/** Vrai si les octets à partir de `debut` sont ceux du texte ASCII donné. */
function ascii(entete: Uint8Array, debut: number, texte: string): boolean {
  for (let index = 0; index < texte.length; index += 1) {
    if (entete[debut + index] !== texte.charCodeAt(index)) return false;
  }
  return true;
}

const OCTET_SYNCHRO_MP3 = 0xff;
/** Les 3 bits hauts du 2e octet d'une trame MPEG audio sont à 1 (synchro sur 11 bits). */
const MASQUE_SYNCHRO_MP3 = 0xe0;
/** Bits 1-2 du 2e octet : la couche MPEG ; 00 est réservé. */
const MASQUE_COUCHE_MP3 = 0x06;

function estMp3(entete: Uint8Array): boolean {
  if (ascii(entete, 0, "ID3")) return true;
  const [premier = 0, second = 0] = entete;
  return (
    premier === OCTET_SYNCHRO_MP3 &&
    (second & MASQUE_SYNCHRO_MP3) === MASQUE_SYNCHRO_MP3 &&
    (second & MASQUE_COUCHE_MP3) !== 0
  );
}

export function detecterFormatAudio(entete: Uint8Array): FormatAudio | null {
  // RF64 et BW64 : les WAV au-delà de 4 Go, que certains logiciels écrivent par défaut.
  const conteneurWav = ["RIFF", "RF64", "BW64"].some((marque) => ascii(entete, 0, marque));
  if (conteneurWav && ascii(entete, 8, "WAVE")) return "wav";
  if (ascii(entete, 0, "fLaC")) return "flac";
  if (ascii(entete, 0, "FORM") && (ascii(entete, 8, "AIFF") || ascii(entete, 8, "AIFC"))) {
    return "aiff";
  }
  if (estMp3(entete)) return "mp3";
  return null;
}

const SIGNATURE_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SIGNATURE_JPEG = [0xff, 0xd8, 0xff];

function commencePar(entete: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((octet, index) => entete[index] === octet);
}

export function detecterFormatImage(entete: Uint8Array): FormatImage | null {
  if (commencePar(entete, SIGNATURE_PNG)) return "png";
  if (commencePar(entete, SIGNATURE_JPEG)) return "jpeg";
  return null;
}

export const TYPES_MIME_IMAGE: Readonly<Record<FormatImage, string>> = {
  jpeg: "image/jpeg",
  png: "image/png",
};
