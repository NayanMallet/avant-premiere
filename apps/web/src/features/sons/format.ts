import type { Genre, StatutTraitement, Visibilite } from "./types";

/** Bornes reprises du contrat et du core (ADR 0012, 0013) pour prévenir avant l'envoi. */
const TAILLE_AUDIO_MAX_OCTETS = 200 * 1024 * 1024;
export const TAILLE_IMAGE_MAX_OCTETS = 5 * 1024 * 1024;
export const TITRE_MAX = 100;

/** Types acceptés par PUT /versions/{id}/audio, reconnus d'après l'extension du fichier. */
const TYPES_AUDIO = {
  wav: "audio/wav",
  wave: "audio/wav",
  mp3: "audio/mpeg",
  flac: "audio/flac",
  aif: "audio/aiff",
  aiff: "audio/aiff",
} as const;

export type TypeAudio = (typeof TYPES_AUDIO)[keyof typeof TYPES_AUDIO];

export const EXTENSIONS_AUDIO = Object.keys(TYPES_AUDIO)
  .map((extension) => `.${extension}`)
  .join(",");

function extensionDe(nom: string): string {
  const point = nom.lastIndexOf(".");
  return point < 0 ? "" : nom.slice(point + 1).toLowerCase();
}

/** Le type MIME à annoncer pour un fichier audio, ou undefined s'il n'est pas pris en charge. */
export function typeAudio(fichier: Pick<File, "name">): TypeAudio | undefined {
  const extension = extensionDe(fichier.name);
  return extension in TYPES_AUDIO ? TYPES_AUDIO[extension as keyof typeof TYPES_AUDIO] : undefined;
}

/** Le titre proposé pour un son d'après le nom de son fichier : sans extension ni tirets bas. */
export function titreDepuisFichier(nom: string): string {
  const point = nom.lastIndexOf(".");
  const base = (point > 0 ? nom.slice(0, point) : nom).replaceAll("_", " ").trim();
  return (base === "" ? "Sans titre" : base).slice(0, TITRE_MAX);
}

/** Refus côté navigateur, avant tout envoi ; l'API vérifie de nouveau (signature, durée). */
export function refusFichierAudio(fichier: Pick<File, "name" | "size">): string | undefined {
  if (typeAudio(fichier) === undefined)
    return "Format non pris en charge : WAV, AIFF, FLAC ou MP3.";
  if (fichier.size > TAILLE_AUDIO_MAX_OCTETS) return "Fichier trop lourd : 200 Mo au plus.";
  return undefined;
}

/** 192000 → « 3:12 » ; null → « – ». */
export function formaterDuree(dureeMs: number | null | undefined): string {
  if (dureeMs === null || dureeMs === undefined) return "–";
  const secondes = Math.round(dureeMs / 1000);
  return `${String(Math.floor(secondes / 60))}:${String(secondes % 60).padStart(2, "0")}`;
}

/** 2_116_878 → « 2,0 Mo ». */
export function formaterTaille(octets: number): string {
  const mo = octets / (1024 * 1024);
  return `${mo.toLocaleString("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} Mo`;
}

export const LIBELLES_STATUT: Readonly<Record<StatutTraitement, string>> = {
  attente_audio: "En attente du fichier",
  en_traitement: "Préparation de l'écoute",
  pret: "Prêt",
  echec: "Échec du traitement",
};

export const LIBELLES_VISIBILITE: Readonly<
  Record<Visibilite, { readonly libelle: string; readonly description: string }>
> = {
  privee: { libelle: "Privé", description: "Seuls tes proches, par un lien de partage." },
  publique: { libelle: "Public", description: "Sur ta page d'artiste, pour tout le monde." },
  programmee: { libelle: "Programmé", description: "Public à la date et l'heure choisies." },
};

export const LIBELLES_GENRE: Readonly<Record<Genre, string>> = {
  rap: "Rap",
  rnb: "R&B",
  pop_urbaine: "Pop urbaine",
  electro: "Électro",
  lofi: "Lo-fi",
  afro: "Afro",
  chanson: "Chanson",
  rock: "Rock",
  autre: "Autre",
};
