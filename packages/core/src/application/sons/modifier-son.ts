import { ValeursInvalides } from "../../domain/erreurs.js";
import {
  appliquerModifications,
  verifierInfos,
  verifierPublication,
} from "../../domain/sons/son.js";

import { sonDuProprietaire } from "./acces.js";
import { versInfos } from "./champs.js";
import { detaillerSon, principaleDe } from "./vues.js";

import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons } from "../ports/depots.js";
import type { ChampsSon } from "./champs.js";
import type { DependancesVues, SonDetaille } from "./vues.js";

export interface DemandeModificationSon extends ChampsSon {
  readonly versionPrincipaleId?: IdVersion;
}

/**
 * Contrat, ligne 32 (écrans 8 et 9) : modifier les infos d'un son, choisir sa
 * version principale, le rendre public quand son audio est prêt.
 */
export class ModifierSon {
  constructor(private readonly dependances: DependancesVues & { readonly sons: DepotSons }) {}

  async executer(
    identite: Identite,
    id: IdSon,
    demande: DemandeModificationSon,
  ): Promise<SonDetaille> {
    const { sons, versions } = this.dependances;
    const son = await sonDuProprietaire(sons, identite, id);
    const versionsDuSon = await versions.listerDuSon(son.id);

    const principaleId = demande.versionPrincipaleId ?? son.versionPrincipaleId;
    if (!versionsDuSon.some((version) => version.id === principaleId)) {
      throw ValeursInvalides.surChamp(
        "/versionPrincipaleId",
        "Cette version n'appartient pas au son.",
      );
    }
    const modifie = {
      ...appliquerModifications(son, versInfos(demande)),
      versionPrincipaleId: principaleId,
    };
    const principale = principaleDe(modifie, versionsDuSon);
    verifierPublication(son.visibilite, modifie.visibilite, principale.statut);
    verifierInfos(modifie, principale.dureeMs);

    await sons.enregistrer(modifie);
    return detaillerSon(this.dependances, modifie);
  }
}
