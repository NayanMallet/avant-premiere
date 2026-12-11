import { compteExporte, fichierJson, partageExporte } from "../../domain/exports/contenu.js";
import { clesStockageExport, marquerPret } from "../../domain/exports/export.js";
import {
  PREFERENCES_NOTIFICATIONS_PAR_DEFAUT,
  PREFERENCES_PAR_DEFAUT,
} from "../../domain/preferences/preferences.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { FichierArchive } from "../../domain/exports/contenu.js";
import type { Partage } from "../../domain/partages/partage.js";
import type { Depots, DepotExports } from "../ports/depots.js";
import type {
  AdressesWeb,
  Archiveur,
  Horloge,
  Messagerie,
  StockageFichiers,
  TacheExport,
} from "../ports/services.js";

type SourcesExport = Pick<
  Depots,
  "comptes" | "artistes" | "preferences" | "sons" | "versions" | "projets" | "partages"
>;

const LISEZMOI = `Avant-première : export de vos données (RGPD, droit à la portabilité).

compte.json        votre compte (sans le mot de passe)
profil.json        votre profil d'artiste, s'il existe
preferences.json   vos préférences et vos notifications
sons.json          vos sons et toutes leurs versions
projets.json       vos projets et leur tracklist
partages.json      vos liens de partage (sans les jetons secrets)

Les dates sont en UTC (ISO 8601). Les fichiers audio ne sont pas joints :
chaque version reste téléchargeable depuis le studio.
`;

const TAILLE_PAGE = 100;

/**
 * Tâche du worker (ligne 17) : rassemble les données du compte, en fait une
 * archive ZIP déposée dans le stockage, marque l'export prêt pour 7 jours et
 * prévient par e-mail. Rejouable : un export déjà prêt ou disparu est ignoré.
 */
export class PreparerExport {
  constructor(
    private readonly dependances: SourcesExport & {
      readonly exports: DepotExports;
      readonly archiveur: Archiveur;
      readonly stockage: StockageFichiers;
      readonly messagerie: Messagerie;
      readonly adresses: AdressesWeb;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(tache: TacheExport): Promise<void> {
    const { exports, comptes, archiveur, stockage, messagerie, adresses, horloge } =
      this.dependances;
    const exportation = await exports.trouverParId(tache.exportId);
    // Rejouée après un succès, ou export effacé entre-temps : rien à refaire.
    if (exportation?.preteLe !== null) return;
    const compte = await comptes.trouverParId(exportation.compteId);
    if (compte === null) return;
    const archive = await archiveur.zipper(await this.rassembler(compte));
    await stockage.deposerOctets(
      clesStockageExport.archive(exportation.id),
      archive,
      "application/zip",
    );
    const prete = marquerPret(exportation, horloge.maintenant());
    await exports.enregistrer(prete);
    await messagerie.envoyerExportPret({
      destinataire: compte.email,
      prenom: compte.prenom,
      url: adresses.exportDonnees(prete.id),
      expireLe: prete.expireLe ?? horloge.maintenant(),
    });
  }

  private async rassembler(compte: Compte): Promise<readonly FichierArchive[]> {
    const { artistes, preferences } = this.dependances;
    return [
      { nom: "LISEZMOI.txt", contenu: new TextEncoder().encode(LISEZMOI) },
      fichierJson("compte.json", compteExporte(compte)),
      fichierJson("profil.json", await artistes.trouverParCompte(compte.id)),
      fichierJson("preferences.json", {
        preferences: (await preferences.lire(compte.id)) ?? PREFERENCES_PAR_DEFAUT,
        notifications:
          (await preferences.lireNotifications(compte.id)) ?? PREFERENCES_NOTIFICATIONS_PAR_DEFAUT,
      }),
      fichierJson("sons.json", await this.sons(compte)),
      fichierJson("projets.json", await this.projets(compte)),
      fichierJson("partages.json", (await this.partages(compte)).map(partageExporte)),
    ];
  }

  private async sons(compte: Compte): Promise<readonly object[]> {
    const { sons, versions } = this.dependances;
    const tous = await sons.listerParIds(compte.id, await sons.listerIds(compte.id));
    return Promise.all(
      tous.map(async (son) => ({ ...son, versions: await versions.listerDuSon(son.id) })),
    );
  }

  private async projets(compte: Compte): Promise<readonly object[]> {
    const { projets } = this.dependances;
    const resultat: object[] = [];
    for (const id of await projets.listerIds(compte.id)) {
      const projet = await projets.trouverParId(id);
      if (projet !== null) resultat.push({ ...projet, sons: await projets.listerSons(id) });
    }
    return resultat;
  }

  private async partages(compte: Compte): Promise<readonly Partage[]> {
    const { partages, horloge } = this.dependances;
    const resultat: Partage[] = [];
    for (let page = 1; ; page += 1) {
      const lot = await partages.lister(compte.id, { avecMasques: true }, horloge.maintenant(), {
        page,
        limit: TAILLE_PAGE,
      });
      resultat.push(...lot.elements);
      if (resultat.length >= lot.total || lot.elements.length === 0) return resultat;
    }
  }
}

/** Tâche planifiée : les archives expirées quittent le stockage, puis la base. */
export class EffacerExportsExpires {
  constructor(
    private readonly dependances: {
      readonly exports: DepotExports;
      readonly stockage: StockageFichiers;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(): Promise<number> {
    const { exports, stockage, horloge } = this.dependances;
    const expires = await exports.listerExpires(horloge.maintenant());
    for (const exportation of expires) {
      await stockage.supprimerDossier(clesStockageExport.dossier(exportation.id));
      await exports.supprimer(exportation.id);
    }
    return expires.length;
  }
}
