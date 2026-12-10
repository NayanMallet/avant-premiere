import { clesStockageArtiste } from "../../domain/artistes/artiste.js";
import {
  DELAI_SUPPRESSION_MS,
  dateDemandeSuppression,
  MOT_CONFIRMATION_SUPPRESSION,
  MOTIF_SUPPRESSION_COMPTE,
} from "../../domain/comptes/compte.js";
import {
  ConfirmationInvalide,
  NonAuthentifie,
  RessourceIntrouvable,
  SuppressionDejaDemandee,
} from "../../domain/erreurs.js";
import { clesStockageExport } from "../../domain/exports/export.js";
import { clesStockageProjet } from "../../domain/projets/projet.js";
import { clesStockage } from "../../domain/versions/version.js";
import { exigerCompte } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";
import type {
  DepotComptes,
  DepotExports,
  DepotProjets,
  DepotSons,
  UniteDeTravail,
} from "../ports/depots.js";
import type { Horloge, StockageFichiers } from "../ports/services.js";

export interface SuppressionProgrammee {
  readonly demandeeLe: Date;
  readonly effectiveLe: Date;
}

/**
 * Contrat, ligne 19 (écran 12, R17) : il faut écrire « SUPPRIMER ». Le
 * compte est désactivé tout de suite : ses liens de partage sont coupés
 * (les proches voient « lien désactivé ») ; l'effacement a lieu à J+30.
 * Se reconnecter reste possible, pour annuler (ligne 20).
 */
export class DemanderSuppressionCompte {
  constructor(
    private readonly dependances: {
      readonly uniteDeTravail: UniteDeTravail;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(
    identite: Identite,
    demande: { readonly confirmation: string },
  ): Promise<SuppressionProgrammee> {
    const connecte = exigerCompte(identite);
    if (demande.confirmation !== MOT_CONFIRMATION_SUPPRESSION) throw new ConfirmationInvalide();
    const demandeeLe = this.dependances.horloge.maintenant();
    const effectiveLe = new Date(demandeeLe.getTime() + DELAI_SUPPRESSION_MS);
    await this.dependances.uniteDeTravail.executer(async ({ comptes, partages }) => {
      const compte = await comptes.trouverParId(connecte.id);
      if (compte === null) throw new NonAuthentifie();
      if (compte.suppressionPrevueLe !== null) throw new SuppressionDejaDemandee();
      await comptes.enregistrer({ ...compte, suppressionPrevueLe: effectiveLe });
      await partages.revoquerTousDe(compte.id, demandeeLe, MOTIF_SUPPRESSION_COMPTE);
    });
    return { demandeeLe, effectiveLe };
  }
}

/** Contrat, ligne 20 : annuler pendant les 30 jours ; les liens coupés par la demande rouvrent. */
export class AnnulerSuppressionCompte {
  constructor(private readonly dependances: { readonly uniteDeTravail: UniteDeTravail }) {}

  async executer(identite: Identite): Promise<void> {
    const connecte = exigerCompte(identite);
    await this.dependances.uniteDeTravail.executer(async ({ comptes, partages }) => {
      const compte = await comptes.trouverParId(connecte.id);
      if (compte === null) throw new NonAuthentifie();
      const demandeeLe = dateDemandeSuppression(compte);
      if (demandeeLe === null) throw new RessourceIntrouvable();
      await comptes.enregistrer({ ...compte, suppressionPrevueLe: null });
      await partages.retablirRevoques(compte.id, demandeeLe, MOTIF_SUPPRESSION_COMPTE);
    });
  }
}

/**
 * Tâche planifiée (R17) : efface les comptes échus. Les fichiers partent
 * d'abord du stockage objet ; la base efface ensuite le compte et tout ce
 * qui en dépend, en cascade. Rend le nombre de comptes effacés.
 */
export class EffacerComptesEchus {
  constructor(
    private readonly dependances: {
      readonly comptes: DepotComptes;
      readonly sons: DepotSons;
      readonly projets: DepotProjets;
      readonly exports: DepotExports;
      readonly stockage: StockageFichiers;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(): Promise<number> {
    const { comptes, horloge } = this.dependances;
    const echus = await comptes.listerSuppressionsEchues(horloge.maintenant());
    for (const compte of echus) await this.effacer(compte);
    return echus.length;
  }

  private async effacer(compte: Compte): Promise<void> {
    const { comptes, sons, projets, exports, stockage } = this.dependances;
    for (const id of await sons.listerIds(compte.id)) {
      await stockage.supprimerDossier(clesStockage.dossierSon(id));
    }
    for (const id of await projets.listerIds(compte.id)) {
      await stockage.supprimerDossier(clesStockageProjet.pochette(id));
    }
    for (const id of await exports.listerIdsDuCompte(compte.id)) {
      await stockage.supprimerDossier(clesStockageExport.dossier(id));
    }
    await stockage.supprimerDossier(clesStockageArtiste.dossier(compte.id));
    await comptes.supprimer(compte.id);
  }
}
