import { EcoutesMaxAtteint, RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";
import { sonIdsDuPartage } from "../partages/sons-du-partage.js";

import { exigerAuditeur, exigerJouable, marquerEcoutee, vueEcoute } from "./acces.js";

import type { Ecoute } from "../../domain/ecoutes/ecoute.js";
import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { UniteDeTravail } from "../ports/depots.js";
import type {
  GenerateurIds,
  GenerateurJetons,
  Horloge,
  StockageFichiers,
} from "../ports/services.js";
import type { VueEcoute } from "./acces.js";

export interface DemandeOuvertureEcoute {
  readonly sonId: IdSon;
  /** Absente : la version principale. */
  readonly versionId?: IdVersion;
  readonly jetonPartage: string;
}

/**
 * Contrat, ligne 61 (écrans 1 et 5) : pas de lecture sans écoute. Le lien doit
 * donner accès (R10) et viser ce son (R11) ; la version doit être prête (R12).
 * L'écoute est comptée sur le partage dans la même transaction que sa création.
 */
export class OuvrirEcoute {
  constructor(
    private readonly dependances: {
      readonly uniteDeTravail: UniteDeTravail;
      readonly stockage: StockageFichiers;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(identite: Identite, demande: DemandeOuvertureEcoute): Promise<VueEcoute> {
    const auditeur = exigerAuditeur(identite);
    const { uniteDeTravail, stockage, horloge, ids, jetons } = this.dependances;
    const maintenant = horloge.maintenant();

    const { ecoute, cleEcoute } = await uniteDeTravail.executer(async (depots) => {
      const partage = await depots.partages.trouverParEmpreinte(
        jetons.empreinte(demande.jetonPartage),
      );
      if (partage === null) throw new RessourceIntrouvable();
      exigerPartageAccessible(partage, maintenant);
      // Un lien de projet ouvre chacun de ses sons non écartés ; un lien de son, ce son seul.
      const couverts = await sonIdsDuPartage(depots, partage);
      const son = await depots.sons.trouverParId(demande.sonId);
      if (son === null || !couverts.includes(son.id)) throw new RessourceIntrouvable();

      const version = await depots.versions.trouverParId(
        demande.versionId ?? son.versionPrincipaleId,
      );
      exigerJouable(version, son.id);
      if (!(await depots.partages.consommerEcoute(partage.id))) {
        throw new EcoutesMaxAtteint(partage.nomSceneArtiste);
      }

      const nouvelle: Ecoute = {
        id: ids.generer("ecoute"),
        sonId: son.id,
        versionId: version.id,
        partageId: partage.id,
        ...auditeur,
        positionMs: 0,
        segmentSuivant: 1,
        ouverteLe: maintenant,
      };
      await depots.ecoutes.ajouter(nouvelle);
      await marquerEcoutee(depots.versions, version, maintenant);
      return { ecoute: nouvelle, cleEcoute: version.cleEcoute };
    });
    return vueEcoute(stockage, ecoute, cleEcoute);
  }
}
