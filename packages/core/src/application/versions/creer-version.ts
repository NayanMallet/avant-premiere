import { verifierNombreDeVersions } from "../../domain/versions/version.js";
import { sonDuProprietaire } from "../sons/acces.js";

import type { IdSon } from "../../domain/valeurs/identifiants.js";
import type { Version } from "../../domain/versions/version.js";
import type { Identite } from "../identite.js";
import type { DepotSons, DepotVersions } from "../ports/depots.js";
import type { GenerateurIds, Horloge } from "../ports/services.js";

/**
 * Contrat, ligne 37 (écran 9) : une nouvelle version (un autre mix), qui
 * attend son fichier. Elle se range après les autres.
 */
export class CreerVersion {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly ids: GenerateurIds;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(identite: Identite, sonId: IdSon, libelle: string): Promise<Version> {
    const { sons, versions, ids, horloge } = this.dependances;
    const son = await sonDuProprietaire(sons, identite, sonId);
    const existantes = await versions.listerDuSon(son.id);
    verifierNombreDeVersions(existantes.length);
    const version: Version = {
      id: ids.generer("version"),
      sonId: son.id,
      libelle: libelle.trim(),
      position: Math.max(...existantes.map((existante) => existante.position)) + 1,
      statut: "attente_audio",
      dureeMs: null,
      cleOriginal: null,
      cleEcoute: null,
      cleFormeOnde: null,
      messageEchec: null,
      ecouteeLe: null,
      ajouteeLe: horloge.maintenant(),
    };
    await versions.ajouter(version);
    return version;
  }
}
