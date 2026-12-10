import { verifierPosition } from "../../domain/ecoutes/ecoute.js";
import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";

import { ecouteDe, marquerEcoutee, versionJouable, vueEcoute } from "./acces.js";

import type { IdEcoute, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotEcoutes, DepotPartages, DepotVersions } from "../ports/depots.js";
import type { Horloge, StockageFichiers } from "../ports/services.js";
import type { VueEcoute } from "./acces.js";

export interface ChangementVersion {
  readonly versionId: IdVersion;
  readonly positionMs: number;
}

/**
 * Contrat, ligne 63 : changer de mix en pleine écoute, au même moment du son.
 * La position doit tomber dans la durée de la nouvelle version (R14).
 */
export class ChangerVersionEcoute {
  constructor(
    private readonly dependances: {
      readonly ecoutes: DepotEcoutes;
      readonly partages: DepotPartages;
      readonly versions: DepotVersions;
      readonly stockage: StockageFichiers;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(
    identite: Identite,
    id: IdEcoute,
    changement: ChangementVersion,
  ): Promise<VueEcoute> {
    const { ecoutes, partages, versions, stockage, horloge } = this.dependances;
    const ecoute = await ecouteDe(ecoutes, identite, id);
    const partage = await partages.trouverParId(ecoute.partageId);
    if (partage === null) throw new RessourceIntrouvable();
    const maintenant = horloge.maintenant();
    exigerPartageAccessible(partage, maintenant, { epuiseAccepte: true });

    const version = await versionJouable(versions, ecoute.sonId, changement.versionId);
    verifierPosition(changement.positionMs, version.dureeMs);
    const modifiee = { ...ecoute, versionId: version.id, positionMs: changement.positionMs };
    await ecoutes.enregistrer(modifiee);
    await marquerEcoutee(versions, version, maintenant);
    return vueEcoute(stockage, modifiee, version.cleEcoute);
  }
}
