import {
  FichierTropLourd,
  FormatAudioNonSupporte,
  PREFIXES_ID,
  TAILLE_ENTETE,
} from "../../src/index.js";

import type {
  ChiffreurJetons,
  AdressesWeb,
  Archiveur,
  FichierArchive,
  TacheExport,
  AnalyseurAudio,
  FichierLocal,
  FileDeTaches,
  NomTache,
  ObjetMesure,
  ReceptionFichiers,
  StockageFichiers,
  TacheVersion,
  TraitementAudio,
  UrlSignee,
  GenerateurIds,
  GenerateurJetons,
  HacheurMotDePasse,
  Horloge,
  Identifiants,
  MessageLienConnexion,
  Messagerie,
  MotDePasse,
  TypeIdentifiant,
} from "../../src/index.js";

/** Horloge arrêtée, que le test avance à la main : aucun sleep. */
export class HorlogeFixe implements Horloge {
  constructor(private instant = new Date("2026-12-11T09:00:00.000Z")) {}

  maintenant(): Date {
    return new Date(this.instant.getTime());
  }

  avancer(millisecondes: number): void {
    this.instant = new Date(this.instant.getTime() + millisecondes);
  }
}

/** Alphabet base32 de Crockford, celui des TypeID. */
const CROCKFORD = "0123456789abcdefghjkmnpqrstvwxyz";

/** TypeID déterministes : un compteur encodé en base32 de Crockford sur 26 caractères. */
export class IdsSequentiels implements GenerateurIds {
  private compteur = 0;

  generer<T extends TypeIdentifiant>(type: T): Identifiants[T] {
    this.compteur += 1;
    let reste = this.compteur;
    let suffixe = "";
    do {
      suffixe = `${CROCKFORD.charAt(reste % 32)}${suffixe}`;
      reste = Math.floor(reste / 32);
    } while (reste > 0);
    return `${PREFIXES_ID[type]}_${suffixe.padStart(26, "0")}` as Identifiants[T];
  }
}

/** Jetons prévisibles et empreinte lisible : les tests peuvent les relire. */
export class JetonsPrevisibles implements GenerateurJetons {
  private compteur = 0;

  generer(octets: number): string {
    this.compteur += 1;
    // base64url : 4 caractères pour 3 octets, arrondi au-dessus.
    const longueur = Math.ceil((octets * 4) / 3);
    return `jeton${String(this.compteur)}`.padEnd(longueur, "x");
  }

  empreinte(jeton: string): string {
    return `empreinte(${jeton})`;
  }
}

/** « Chiffrement » réversible et lisible : les tests vérifient qu'aucun jeton n'est stocké en clair. */
export class ChiffreurFactice implements ChiffreurJetons {
  chiffrer(jeton: string): string {
    return `chiffre(${jeton})`;
  }

  dechiffrer(chiffre: string): string {
    return chiffre.slice("chiffre(".length, -1);
  }
}

export class HacheurFactice implements HacheurMotDePasse {
  verificationsFactices = 0;

  hacher(motDePasse: MotDePasse): Promise<string> {
    return Promise.resolve(`hache(${motDePasse})`);
  }

  verifier(motDePasse: string, empreinte: string): Promise<boolean> {
    return Promise.resolve(empreinte === `hache(${motDePasse})`);
  }

  verifierFactice(): Promise<void> {
    this.verificationsFactices += 1;
    return Promise.resolve();
  }
}

export class MessagerieEnMemoire implements Messagerie {
  readonly liensConnexion: MessageLienConnexion[] = [];
  readonly confirmationsEmail: MessageLienConnexion[] = [];
  readonly exportsPrets: MessageLienConnexion[] = [];

  envoyerExportPret(message: MessageLienConnexion): Promise<void> {
    this.exportsPrets.push(message);
    return Promise.resolve();
  }

  envoyerConfirmationEmail(message: MessageLienConnexion): Promise<void> {
    this.confirmationsEmail.push(message);
    return Promise.resolve();
  }

  envoyerLienConnexion(message: MessageLienConnexion): Promise<void> {
    this.liensConnexion.push(message);
    return Promise.resolve();
  }

  /** Le jeton du dernier lien envoyé, tel que la personne le lirait dans l'e-mail. */
  dernierJeton(): string {
    const dernier = this.liensConnexion.at(-1);
    if (dernier === undefined) throw new Error("Aucun lien de connexion envoyé.");
    return dernier.url.slice(dernier.url.lastIndexOf("/") + 1);
  }
}

export const ADRESSES_WEB_TEST: AdressesWeb = {
  lienConnexion: (jeton) => `https://web.test/connexion/lien/${jeton}`,
  confirmationEmail: (jeton) => `https://web.test/confirmer-email/${jeton}`,
  lienPartage: (jeton) => `https://web.test/p/${jeton}`,
  exportDonnees: (id) => `https://web.test/reglages?export=${id}`,
};

/** Un fichier « reçu » gardé en mémoire : les tests lisent ce qui a été déposé. */
export class FichierEnMemoire implements FichierLocal {
  supprime = false;

  constructor(
    readonly reference: string,
    readonly octets: Uint8Array,
  ) {}

  get taille(): number {
    return this.octets.length;
  }

  get entete(): Uint8Array {
    return this.octets.slice(0, TAILLE_ENTETE);
  }

  supprimer(): Promise<void> {
    this.supprime = true;
    return Promise.resolve();
  }
}

/** Réception : lit tout le flux en mémoire, mais respecte la taille maximale comme le disque. */
export class ReceptionEnMemoire implements ReceptionFichiers {
  readonly fichiers: FichierEnMemoire[] = [];

  async recevoir(
    contenu: AsyncIterable<Uint8Array>,
    tailleMaxOctets: number,
  ): Promise<FichierLocal> {
    const morceaux: Uint8Array[] = [];
    let taille = 0;
    for await (const morceau of contenu) {
      taille += morceau.length;
      if (taille > tailleMaxOctets) throw new FichierTropLourd(tailleMaxOctets);
      morceaux.push(morceau);
    }
    const octets = new Uint8Array(taille);
    let position = 0;
    for (const morceau of morceaux) {
      octets.set(morceau, position);
      position += morceau.length;
    }
    const fichier = new FichierEnMemoire(`memoire:${String(this.fichiers.length)}`, octets);
    this.fichiers.push(fichier);
    return fichier;
  }
}

export interface ObjetStocke {
  readonly octets: Uint8Array;
  readonly typeMime: string;
}

export class StockageEnMemoire implements StockageFichiers {
  readonly objets = new Map<string, ObjetStocke>();

  constructor(private readonly horloge: Horloge) {}

  deposer(cle: string, fichier: FichierLocal, typeMime: string): Promise<void> {
    const octets = fichier instanceof FichierEnMemoire ? fichier.octets : new Uint8Array();
    this.objets.set(cle, { octets, typeMime });
    return Promise.resolve();
  }

  deposerOctets(cle: string, octets: Uint8Array, typeMime: string): Promise<void> {
    this.objets.set(cle, { octets, typeMime });
    return Promise.resolve();
  }

  telecharger(cle: string): Promise<FichierLocal> {
    const objet = this.objets.get(cle);
    if (objet === undefined) return Promise.reject(new Error(`Objet absent : ${cle}`));
    return Promise.resolve(new FichierEnMemoire(`telecharge:${cle}`, objet.octets));
  }

  urlSignee(cle: string): Promise<UrlSignee> {
    const expireLe = new Date(this.horloge.maintenant().getTime() + DUREE_URL_SIGNEE_MS);
    return Promise.resolve({ url: `https://stockage.test/${cle}?signature=test`, expireLe });
  }

  mesurer(prefixe: string): Promise<readonly ObjetMesure[]> {
    return Promise.resolve(
      [...this.objets.entries()]
        .filter(([cle]) => cle.startsWith(prefixe))
        .map(([cle, objet]) => ({ cle, octets: objet.octets.length })),
    );
  }

  supprimerDossier(prefixe: string): Promise<void> {
    for (const cle of [...this.objets.keys()]) {
      if (cle.startsWith(prefixe)) this.objets.delete(cle);
    }
    return Promise.resolve();
  }
}

const DUREE_URL_SIGNEE_MS = 5 * 60 * 1000;

/** Durée renvoyée par « ffprobe » : réglable par le test, ou un échec simulé. */
export class AnalyseurFactice implements AnalyseurAudio {
  dureeMsSuivante = 192_000;
  illisible = false;

  dureeMs(): Promise<number> {
    if (this.illisible) return Promise.reject(new FormatAudioNonSupporte());
    return Promise.resolve(this.dureeMsSuivante);
  }
}

/** « ffmpeg » : une copie d'écoute marquée, des échantillons fixés par le test. */
export class TraitementFactice implements TraitementAudio {
  echecs = 0;
  echantillons = new Int16Array([0, 16_384, -16_384, 32_767, -32_768, 0, 0, 0]);
  readonly fichiersProduits: FichierEnMemoire[] = [];

  convertirPourEcoute(source: FichierLocal): Promise<FichierLocal> {
    if (this.echecs > 0) {
      this.echecs -= 1;
      return Promise.reject(new Error("ffmpeg a échoué"));
    }
    const fichier = new FichierEnMemoire(
      `ecoute:${source.reference}`,
      new TextEncoder().encode("m4a"),
    );
    this.fichiersProduits.push(fichier);
    return Promise.resolve(fichier);
  }

  echantillonsMono(): Promise<Int16Array> {
    if (this.echecs > 0) {
      this.echecs -= 1;
      return Promise.reject(new Error("ffmpeg a échoué"));
    }
    return Promise.resolve(this.echantillons);
  }
}

export interface TachePubliee {
  readonly nom: NomTache;
  readonly donnees: TacheVersion;
}

export class FileEnMemoire implements FileDeTaches {
  readonly publiees: TachePubliee[] = [];
  readonly exports: TacheExport[] = [];

  publierExport(donnees: TacheExport): Promise<void> {
    this.exports.push(donnees);
    return Promise.resolve();
  }

  publier(nom: NomTache, donnees: TacheVersion): Promise<void> {
    this.publiees.push({ nom, donnees });
    return Promise.resolve();
  }
}

/** Archiveur factice : garde les fichiers reçus, rend leurs noms à la suite (pas un vrai ZIP). */
export class ArchiveurEnMemoire implements Archiveur {
  fichiers: readonly FichierArchive[] = [];

  zipper(fichiers: readonly FichierArchive[]): Promise<Uint8Array> {
    this.fichiers = fichiers;
    return Promise.resolve(new TextEncoder().encode(fichiers.map((f) => f.nom).join("\n")));
  }

  /** Le contenu JSON d'un fichier de la dernière archive. */
  json(nom: string): unknown {
    const fichier = this.fichiers.find((f) => f.nom === nom);
    if (fichier === undefined) throw new Error(`Fichier absent de l'archive : ${nom}`);
    return JSON.parse(new TextDecoder().decode(fichier.contenu));
  }
}

/** Un faux fichier WAV : la signature RIFF/WAVE suivie d'octets quelconques. */
export function octetsWav(taille = 64): Uint8Array {
  const octets = new Uint8Array(Math.max(taille, TAILLE_ENTETE));
  octets.set(new TextEncoder().encode("RIFF"), 0);
  octets.set(new TextEncoder().encode("WAVE"), 8);
  return octets;
}

export function octetsPng(): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
}

/** Un flux d'un seul morceau, comme le corps d'une requête. */
export async function* flux(octets: Uint8Array): AsyncIterable<Uint8Array> {
  yield await Promise.resolve(octets);
}
