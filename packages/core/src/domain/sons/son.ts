import { SonPasPret, ValeursInvalides } from "../erreurs.js";

import type { IdCompte, IdSon, IdVersion } from "../valeurs/identifiants.js";
import type { Slug } from "../valeurs/slug.js";
import type { StatutTraitement } from "../versions/version.js";

export const VISIBILITES = ["privee", "publique", "programmee"] as const;
export type Visibilite = (typeof VISIBILITES)[number];

export const GENRES = [
  "rap",
  "rnb",
  "pop_urbaine",
  "electro",
  "lofi",
  "afro",
  "chanson",
  "rock",
  "autre",
] as const;
export type Genre = (typeof GENRES)[number];

/** Tris de l'écran « Sons » (ligne 30) ; par défaut, les plus récents d'abord. */
export const TRIS_SONS = ["-creeLe", "creeLe", "titre", "-ecoutes"] as const;
export type TriSons = (typeof TRIS_SONS)[number];

export interface Section {
  readonly libelle: string;
  readonly debutMs: number;
}

/** Ce que l'artiste décrit de son son (écrans 7 et 8) : tout sauf l'audio. */
export interface InfosSon {
  readonly titre: string;
  readonly visibilite: Visibilite;
  readonly publieLe: Date | null;
  readonly slug: Slug | null;
  readonly genre: Genre | null;
  readonly tags: readonly string[];
  readonly description: string | null;
  readonly artistes: readonly string[];
  readonly sections: readonly Section[];
  readonly commentairesAutorises: boolean;
  readonly votesAutorises: boolean;
  /** Coupé par défaut : un son inédit peut fuiter (protection par défaut, RGPD). */
  readonly telechargementAutorise: boolean;
  readonly tempo: number | null;
  readonly tonalite: string | null;
  /** Date seule (AAAA-MM-JJ), sans fuseau : un jour de studio. */
  readonly enregistreLe: string | null;
  readonly credits: string | null;
  readonly paroles: string | null;
}

export interface Son extends InfosSon {
  readonly id: IdSon;
  readonly artisteId: IdCompte;
  readonly versionPrincipaleId: IdVersion;
  /** Clé de la pochette dans le stockage objet ; jamais exposée telle quelle. */
  readonly pochetteCle: string | null;
  readonly creeLe: Date;
}

/** Réglages d'un son quand l'artiste ne les donne pas (préférences : jalon M6). */
export const REGLAGES_PAR_DEFAUT = {
  commentairesAutorises: true,
  votesAutorises: true,
  telechargementAutorise: false,
} as const;

export const LIBELLE_VERSION_PRINCIPALE = "Version principale";

/** Un son public ou programmé est lisible hors partage : son audio doit être prêt. */
export function estPublic(visibilite: Visibilite): boolean {
  return visibilite !== "privee";
}

/**
 * Règles qu'un schéma ne peut pas exprimer, vérifiées sur l'état final d'un son :
 * - une date de publication pour un son programmé ;
 * - une adresse (slug) seulement pour un son public ;
 * - des sections dans la durée du son, quand elle est connue.
 */
export function verifierInfos(infos: InfosSon, dureeMs: number | null): void {
  if (infos.visibilite === "programmee" && infos.publieLe === null) {
    throw ValeursInvalides.surChamp(
      "/publieLe",
      "Choisis la date de publication du son programmé.",
    );
  }
  if (infos.slug !== null && !estPublic(infos.visibilite)) {
    throw ValeursInvalides.surChamp("/slug", "Seul un son public a une adresse de page.");
  }
  if (dureeMs === null) return;
  const index = infos.sections.findIndex((section) => section.debutMs >= dureeMs);
  if (index !== -1) {
    throw ValeursInvalides.surChamp(
      `/sections/${String(index)}/debutMs`,
      "Cette section commence après la fin du son.",
    );
  }
}

/**
 * Passer un son en public (ou programmé) n'est possible que si sa version
 * principale est prête (contrat, ligne 32 : `son-pas-pret`).
 */
export function verifierPublication(
  avant: Visibilite,
  apres: Visibilite,
  statutPrincipale: StatutTraitement,
): void {
  if (!estPublic(avant) && estPublic(apres) && statutPrincipale !== "pret") {
    throw new SonPasPret();
  }
}

/** Un son qui redevient privé perd son adresse publique. */
export function appliquerModifications(son: Son, modifications: Partial<InfosSon>): Son {
  const modifie: Son = { ...son, ...modifications };
  if (!estPublic(modifie.visibilite)) return { ...modifie, slug: null };
  return modifie;
}
