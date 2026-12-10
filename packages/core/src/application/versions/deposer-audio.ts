import { FormatAudioNonSupporte } from "../../domain/erreurs.js";
import { detecterFormatAudio } from "../../domain/fichiers/signatures.js";
import {
  audioRecu,
  clesStockage,
  dureeDeReference,
  verifierDureeCompatible,
  verifierRemplacable,
} from "../../domain/versions/version.js";
import { versionDuProprietaire } from "../sons/acces.js";
import { TACHES } from "../taches.js";

import type { FormatAudio } from "../../domain/fichiers/signatures.js";
import type { IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Version } from "../../domain/versions/version.js";
import type { Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";
import type {
  AnalyseurAudio,
  FichierLocal,
  FileDeTaches,
  ReceptionFichiers,
  StockageFichiers,
} from "../ports/services.js";

/** Contrat, ligne 38 : 200 Mo au plus (question Q1 de docs/pilotage : 2 Go à l'écran 7). */
export const TAILLE_AUDIO_MAX_OCTETS = 200 * 1024 * 1024;

const TYPES_MIME_AUDIO: Readonly<Record<FormatAudio, string>> = {
  wav: "audio/wav",
  mp3: "audio/mpeg",
  flac: "audio/flac",
  aiff: "audio/aiff",
};

/**
 * Contrat, ligne 38 (écrans 7 et 9) : recevoir le fichier d'une version en
 * flux, le reconnaître par sa signature, lire sa durée tout de suite (R5),
 * le ranger dans le stockage, puis confier la conversion au worker (202).
 */
export class DeposerAudio {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly reception: ReceptionFichiers;
      readonly analyseur: AnalyseurAudio;
      readonly stockage: StockageFichiers;
      readonly taches: FileDeTaches;
    },
  ) {}

  async executer(
    identite: Identite,
    id: IdVersion,
    contenu: AsyncIterable<Uint8Array>,
  ): Promise<Version> {
    const { version, son } = await versionDuProprietaire(this.dependances, identite, id);
    // R7 avant de lire le moindre octet : inutile de recevoir 200 Mo pour les refuser.
    verifierRemplacable(version);

    const fichier = await this.dependances.reception.recevoir(contenu, TAILLE_AUDIO_MAX_OCTETS);
    try {
      return await this.accepter(fichier, version, son.versionPrincipaleId);
    } finally {
      await fichier.supprimer();
    }
  }

  private async accepter(
    fichier: FichierLocal,
    version: Version,
    principaleId: IdVersion,
  ): Promise<Version> {
    const { versions, analyseur, stockage, taches } = this.dependances;
    const format = detecterFormatAudio(fichier.entete);
    if (format === null) throw new FormatAudioNonSupporte();
    const dureeMs = await analyseur.dureeMs(fichier);

    const versionsDuSon = await versions.listerDuSon(version.sonId);
    verifierDureeCompatible(dureeMs, dureeDeReference(version.id, principaleId, versionsDuSon));
    // Une première écoute a pu commencer pendant l'envoi : R7 se vérifie encore.
    const actuelle = versionsDuSon.find((candidate) => candidate.id === version.id) ?? version;
    verifierRemplacable(actuelle);

    const recue = audioRecu(actuelle, dureeMs);
    await stockage.deposer(clesStockage.original(recue), fichier, TYPES_MIME_AUDIO[format]);
    await versions.enregistrer(recue);
    await taches.publier(TACHES.traiterAudio, { versionId: recue.id });
    return recue;
  }
}
