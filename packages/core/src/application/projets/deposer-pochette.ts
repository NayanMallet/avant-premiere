import { FormatImageNonSupporte } from "../../domain/erreurs.js";
import { detecterFormatImage, TYPES_MIME_IMAGE } from "../../domain/fichiers/signatures.js";
import { clesStockageProjet } from "../../domain/projets/projet.js";
import { TAILLE_IMAGE_MAX_OCTETS } from "../sons/deposer-pochette.js";

import { projetDuProprietaire } from "./acces.js";
import { detaillerProjet } from "./vues.js";

import type { IdProjet } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { ReceptionFichiers } from "../ports/services.js";
import type { DependancesVuesProjet, ProjetDetaille } from "./vues.js";

/** Contrat, ligne 48 (écran 10) : la pochette d'un projet, JPEG ou PNG de 5 Mo au plus. */
export class DeposerPochetteProjet {
  constructor(
    private readonly dependances: DependancesVuesProjet & {
      readonly reception: ReceptionFichiers;
    },
  ) {}

  async executer(
    identite: Identite,
    id: IdProjet,
    contenu: AsyncIterable<Uint8Array>,
  ): Promise<ProjetDetaille> {
    const { projets, reception, stockage } = this.dependances;
    const projet = await projetDuProprietaire(projets, identite, id);
    const fichier = await reception.recevoir(contenu, TAILLE_IMAGE_MAX_OCTETS);
    try {
      const format = detecterFormatImage(fichier.entete);
      if (format === null) throw new FormatImageNonSupporte();
      const cle = clesStockageProjet.pochette(projet.id);
      await stockage.deposer(cle, fichier, TYPES_MIME_IMAGE[format]);
      const modifie = { ...projet, pochetteCle: cle };
      await projets.enregistrer(modifie);
      return await detaillerProjet(this.dependances, modifie);
    } finally {
      await fichier.supprimer();
    }
  }
}
