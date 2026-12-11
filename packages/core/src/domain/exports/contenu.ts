import type { Compte } from "../comptes/compte.js";
import type { Partage } from "../partages/partage.js";

/**
 * Ce qui sort dans l'archive : tout ce que la personne a confié, sauf les
 * secrets. L'empreinte du mot de passe et les jetons des liens (empreinte et
 * copie chiffrée) ne quittent jamais la base.
 */
export type CompteExporte = Omit<Compte, "motDePasseHache">;

/** Liste blanche plutôt que liste noire : un champ secret ajouté plus tard ne fuit pas. */
export function compteExporte(compte: Compte): CompteExporte {
  return {
    id: compte.id,
    email: compte.email,
    prenom: compte.prenom,
    role: compte.role,
    langue: compte.langue,
    creeLe: compte.creeLe,
    suppressionPrevueLe: compte.suppressionPrevueLe,
  };
}

export type PartageExporte = Omit<Partage, "empreinteJeton" | "jetonChiffre">;

export function partageExporte(partage: Partage): PartageExporte {
  return {
    id: partage.id,
    artisteId: partage.artisteId,
    nomSceneArtiste: partage.nomSceneArtiste,
    cible: partage.cible,
    expireLe: partage.expireLe,
    revoqueLe: partage.revoqueLe,
    motifRevocation: partage.motifRevocation,
    masqueLe: partage.masqueLe,
    ecoutesMax: partage.ecoutesMax,
    ecoutesUtilisees: partage.ecoutesUtilisees,
    anonymatAutorise: partage.anonymatAutorise,
    sondageId: partage.sondageId,
    commentairesAutorises: partage.commentairesAutorises,
    aveugle: partage.aveugle,
    creeLe: partage.creeLe,
  };
}

export interface FichierArchive {
  readonly nom: string;
  readonly contenu: Uint8Array;
}

/** Un fichier JSON lisible (indenté) de l'archive ; les dates sortent en ISO 8601. */
export function fichierJson(nom: string, donnees: unknown): FichierArchive {
  return { nom, contenu: new TextEncoder().encode(`${JSON.stringify(donnees, null, 2)}\n`) };
}
