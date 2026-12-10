import { FormatImageNonSupporte } from "../../domain/erreurs.js";
import { detecterFormatImage, TYPES_MIME_IMAGE } from "../../domain/fichiers/signatures.js";
import { clesStockage } from "../../domain/versions/version.js";

import { sonDuProprietaire } from "./acces.js";
import { detaillerSon } from "./vues.js";

import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons } from "../ports/depots.js";
import type { ReceptionFichiers } from "../ports/services.js";
import type { DependancesVues, SonDetaille } from "./vues.js";

/** Contrat : une image de pochette, de photo ou de bannière fait 5 Mo au plus. */
export const TAILLE_IMAGE_MAX_OCTETS = 5 * 1024 * 1024;

/**
 * Contrat, ligne 34 (écrans 8 et 9) : la pochette d'un son, JPEG ou PNG,
 * reconnue par sa signature binaire.
 */
export class DeposerPochetteSon {
  constructor(
    private readonly dependances: DependancesVues & {
      readonly sons: DepotSons;
      readonly reception: ReceptionFichiers;
    },
  ) {}

  async executer(
    identite: Identite,
    id: IdSon,
    contenu: AsyncIterable<Uint8Array>,
  ): Promise<SonDetaille> {
    const { sons, reception, stockage } = this.dependances;
    const son = await sonDuProprietaire(sons, identite, id);
    const fichier = await reception.recevoir(contenu, TAILLE_IMAGE_MAX_OCTETS);
    try {
      const format = detecterFormatImage(fichier.entete);
      if (format === null) throw new FormatImageNonSupporte();
      const cle = clesStockage.pochette(son.id);
      await stockage.deposer(cle, fichier, TYPES_MIME_IMAGE[format]);
      const modifie = { ...son, pochetteCle: cle };
      await sons.enregistrer(modifie);
      return await detaillerSon(this.dependances, modifie);
    } finally {
      await fichier.supprimer();
    }
  }
}
