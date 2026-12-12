import { FiltreInvalide } from "../../domain/erreurs.js";
import { resumer } from "../../domain/statistiques/resume.js";
import { trierVersions } from "../../domain/versions/version.js";
import { sonDuProprietaire } from "../sons/acces.js";

import { dureeDe } from "./resumes.js";
import { surLaVersion } from "./statistiques-son.js";

import type { Resume } from "../../domain/statistiques/resume.js";
import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons } from "../ports/depots.js";
import type { DependancesStatistiques } from "./resumes.js";

/** On compare quatre versions au plus, côte à côte. */
export const VERSIONS_COMPAREES_MAX = 4;

export interface VersionComparee {
  readonly versionId: IdVersion;
  readonly libelle: string;
  readonly resume: Resume;
}

/**
 * Contrat, ligne 76 (écrans 3 et 9) : les versions d'un son côte à côte.
 * Sans `?versions`, les quatre premières dans l'ordre du son.
 */
export class ComparerVersions {
  constructor(
    private readonly dependances: DependancesStatistiques & { readonly sons: DepotSons },
  ) {}

  async executer(
    identite: Identite,
    id: IdSon,
    demandees: readonly IdVersion[] | null,
  ): Promise<readonly VersionComparee[]> {
    const { sons, versions, statistiques } = this.dependances;
    // Ligne 76 sans 401 ni 403 : seul l'artiste du son le voit, les autres reçoivent 404 (M7).
    const son = await sonDuProprietaire(sons, identite, id);
    const toutes = trierVersions(await versions.listerDuSon(son.id), son.versionPrincipaleId);
    const choisies = demandees === null ? toutes.slice(0, VERSIONS_COMPAREES_MAX) : [];
    for (const versionId of demandees ?? []) {
      const version = toutes.find((candidate) => candidate.id === versionId);
      if (version === undefined) {
        throw new FiltreInvalide("Une des versions demandées n'appartient pas à ce son.");
      }
      if (!choisies.includes(version)) choisies.push(version);
    }
    if (choisies.length > VERSIONS_COMPAREES_MAX) {
      throw new FiltreInvalide("Compare quatre versions au plus.");
    }
    const [ecoutes, votes, dureeMs] = await Promise.all([
      statistiques.ecoutes([son.id], { depuis: null, jusqua: null }),
      statistiques.votesParVersion(son.id),
      dureeDe(versions, son),
    ]);
    return choisies.map((version) => ({
      versionId: version.id,
      libelle: version.libelle,
      resume: resumer(surLaVersion(ecoutes, version.id), dureeMs, votes.get(version.id) ?? 0),
    }));
  }
}
