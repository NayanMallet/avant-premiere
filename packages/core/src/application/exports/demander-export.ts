import { ExportEnCours, RessourceIntrouvable } from "../../domain/erreurs.js";
import { clesStockageExport, statutExport } from "../../domain/exports/export.js";
import { exigerCompte } from "../identite.js";

import type { Export, StatutExport } from "../../domain/exports/export.js";
import type { IdExport } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotExports } from "../ports/depots.js";
import type { FileDeTaches, GenerateurIds, Horloge, StockageFichiers } from "../ports/services.js";

export interface VueExport {
  readonly id: IdExport;
  readonly statut: StatutExport;
  /** Seulement quand l'archive est prête : URL signée, valable quelques minutes. */
  readonly url: string | null;
  readonly expireLe: Date | null;
}

/**
 * Contrat, ligne 17 (écran 12, R17) : l'archive est préparée par le worker,
 * la réponse 202 donne l'adresse à suivre. Un seul export en préparation à
 * la fois par compte (409) ; la base le garantit aussi (index unique partiel).
 */
export class DemanderExport {
  constructor(
    private readonly dependances: {
      readonly exports: DepotExports;
      readonly taches: FileDeTaches;
      readonly ids: GenerateurIds;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(identite: Identite): Promise<VueExport> {
    const compte = exigerCompte(identite);
    const { exports, taches, ids, horloge } = this.dependances;
    if ((await exports.enPreparation(compte.id)) !== null) throw new ExportEnCours();
    const exportation: Export = {
      id: ids.generer("export"),
      compteId: compte.id,
      demandeLe: horloge.maintenant(),
      preteLe: null,
      expireLe: null,
    };
    await exports.ajouter(exportation);
    await taches.publierExport({ exportId: exportation.id });
    return { id: exportation.id, statut: "en_preparation", url: null, expireLe: null };
  }
}

/**
 * Contrat, ligne 18 : suivre un export. Celui d'un autre compte est
 * introuvable (404), pas interdit : on ne révèle pas qu'il existe. Le contrat
 * ne prévoit pas de 401 ici : sans session, la réponse est aussi 404 (écart M6c).
 */
export class LireExport {
  constructor(
    private readonly dependances: {
      readonly exports: DepotExports;
      readonly stockage: StockageFichiers;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(identite: Identite, id: IdExport): Promise<VueExport> {
    const { exports, stockage, horloge } = this.dependances;
    if (identite.compte === null) throw new RessourceIntrouvable();
    const exportation = await exports.trouverParId(id);
    if (exportation?.compteId !== identite.compte.id) throw new RessourceIntrouvable();
    const statut = statutExport(exportation, horloge.maintenant());
    const url =
      statut === "pret"
        ? (await stockage.urlSignee(clesStockageExport.archive(exportation.id))).url
        : null;
    return { id: exportation.id, statut, url, expireLe: exportation.expireLe };
  }
}
