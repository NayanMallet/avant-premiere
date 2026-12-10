import { clesStockageArtiste, verifierProfil } from "../../domain/artistes/artiste.js";
import { FormatImageNonSupporte, RessourceIntrouvable } from "../../domain/erreurs.js";
import { detecterFormatImage, TYPES_MIME_IMAGE } from "../../domain/fichiers/signatures.js";
import { exigerArtiste } from "../sons/acces.js";
import { TAILLE_IMAGE_MAX_OCTETS } from "../sons/deposer-pochette.js";

import { presenterArtiste } from "./vues.js";

import type { ModificationProfil, ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Identite } from "../identite.js";
import type { ReceptionFichiers } from "../ports/services.js";
import type { DependancesVueArtiste, VueArtiste } from "./vues.js";

const REFUS = "Seul un compte d'artiste a une page.";

async function monProfil(
  dependances: DependancesVueArtiste,
  identite: Identite,
): Promise<ProfilArtiste> {
  const compte = exigerArtiste(identite, REFUS);
  const profil = await dependances.artistes.trouverParCompte(compte.id);
  // Invariant : un artiste a son profil dès l'inscription (ligne 1).
  if (profil === null) throw new RessourceIntrouvable();
  return profil;
}

/**
 * Contrat, ligne 26 (écran 11) : modifier son profil. Changer d'adresse
 * libère l'ancienne ; une adresse déjà prise répond 409 (R19).
 */
export class ModifierMonProfil {
  constructor(private readonly dependances: DependancesVueArtiste) {}

  async executer(identite: Identite, modification: ModificationProfil): Promise<VueArtiste> {
    const profil = await monProfil(this.dependances, identite);
    const modifie: ProfilArtiste = {
      ...profil,
      ...modification,
      ...(modification.nomScene === undefined ? {} : { nomScene: modification.nomScene.trim() }),
    };
    verifierProfil(modifie);
    await this.dependances.artistes.enregistrer(modifie);
    return presenterArtiste(this.dependances, modifie);
  }
}

export type ImageProfil = "photo" | "banniere";

/**
 * Contrat, lignes 27 et 28 : la photo ou la bannière, JPEG ou PNG de 5 Mo au
 * plus, reconnue par sa signature binaire. La nouvelle remplace l'ancienne.
 */
export class RemplacerImageProfil {
  constructor(
    private readonly dependances: DependancesVueArtiste & {
      readonly reception: ReceptionFichiers;
    },
  ) {}

  async executer(
    identite: Identite,
    image: ImageProfil,
    contenu: AsyncIterable<Uint8Array>,
  ): Promise<VueArtiste> {
    const { artistes, reception, stockage } = this.dependances;
    const profil = await monProfil(this.dependances, identite);
    const fichier = await reception.recevoir(contenu, TAILLE_IMAGE_MAX_OCTETS);
    try {
      const format = detecterFormatImage(fichier.entete);
      if (format === null) throw new FormatImageNonSupporte();
      const cle = clesStockageArtiste[image](profil.compteId);
      await stockage.deposer(cle, fichier, TYPES_MIME_IMAGE[format]);
      const modifie: ProfilArtiste =
        image === "photo" ? { ...profil, photoCle: cle } : { ...profil, banniereCle: cle };
      await artistes.enregistrer(modifie);
      return await presenterArtiste(this.dependances, modifie);
    } finally {
      await fichier.supprimer();
    }
  }
}
