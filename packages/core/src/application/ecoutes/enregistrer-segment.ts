import { memeContenu, verifierContenuSegment } from "../../domain/ecoutes/ecoute.js";
import { SegmentDifferent } from "../../domain/erreurs.js";

import { ecouteDe, versionJouable } from "./acces.js";

import type { ContenuSegment, Segment } from "../../domain/ecoutes/ecoute.js";
import type { IdEcoute } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { UniteDeTravail } from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";

/** « cree » : premier envoi (201) ; « identique » : renvoi ignoré (204). */
export interface SegmentEnregistre {
  readonly resultat: "cree" | "identique";
  readonly segment: Segment;
}

/**
 * Contrat, ligne 64 : un lot de passages toutes les dix secondes environ.
 * Après une coupure réseau, le lecteur renvoie le même numéro : jamais compté
 * deux fois (R13). Les passages tombent dans la durée de la version (R14).
 */
export class EnregistrerSegment {
  constructor(
    private readonly dependances: {
      readonly uniteDeTravail: UniteDeTravail;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(
    identite: Identite,
    id: IdEcoute,
    numero: number,
    contenu: ContenuSegment,
  ): Promise<SegmentEnregistre> {
    const recuLe = this.dependances.horloge.maintenant();
    return this.dependances.uniteDeTravail.executer(async (depots) => {
      const ecoute = await ecouteDe(depots.ecoutes, identite, id);
      const version = await versionJouable(depots.versions, ecoute.sonId, contenu.versionId);
      verifierContenuSegment(contenu, version.dureeMs);

      const segment: Segment = { ...contenu, ecouteId: ecoute.id, numero, recuLe };
      const resultat = await depots.segments.ajouterSiNouveau(segment);
      if (!resultat.cree) {
        if (!memeContenu(resultat.existant, contenu)) throw new SegmentDifferent(numero);
        return { resultat: "identique", segment: resultat.existant };
      }
      // Un segment en retard (renvoyé après une coupure) ne fait pas reculer la position.
      if (numero >= ecoute.segmentSuivant) {
        await depots.ecoutes.enregistrer({
          ...ecoute,
          positionMs: contenu.positionMs,
          segmentSuivant: numero + 1,
        });
      }
      return { resultat: "cree", segment };
    });
  }
}
