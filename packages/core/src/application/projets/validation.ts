import { tracklist, verifierValidation } from "../../domain/projets/projet.js";

import { projetDuProprietaire } from "./acces.js";

import type { IdProjet, IdSon } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotProjets } from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";

export interface Validation {
  readonly projetId: IdProjet;
  readonly valideLe: Date;
  readonly tracklist: readonly IdSon[];
}

/** Contrat, ligne 53 (écran 2) : « Valider la tracklist » la fige (R8). */
export class ValiderTracklist {
  constructor(
    private readonly dependances: { readonly projets: DepotProjets; readonly horloge: Horloge },
  ) {}

  async executer(identite: Identite, id: IdProjet): Promise<Validation> {
    const { projets, horloge } = this.dependances;
    const projet = await projetDuProprietaire(projets, identite, id);
    const sons = await projets.listerSons(projet.id);
    verifierValidation(projet, sons);
    const valideLe = horloge.maintenant();
    await projets.enregistrer({ ...projet, valideLe });
    return { projetId: projet.id, valideLe, tracklist: tracklist(sons) };
  }
}

/** Contrat, ligne 54 : « Déverrouiller ». Sans effet sur une tracklist déjà libre. */
export class DeverrouillerTracklist {
  constructor(private readonly dependances: { readonly projets: DepotProjets }) {}

  async executer(identite: Identite, id: IdProjet): Promise<void> {
    const { projets } = this.dependances;
    const projet = await projetDuProprietaire(projets, identite, id);
    if (projet.valideLe === null) return;
    await projets.enregistrer({ ...projet, valideLe: null });
  }
}
