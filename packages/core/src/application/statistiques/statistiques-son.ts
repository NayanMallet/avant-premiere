import { FiltreInvalide, RessourceIntrouvable } from "../../domain/erreurs.js";
import { lecturesParTranche, PAS_MS, pic, retention } from "../../domain/statistiques/calculs.js";
import { resumer } from "../../domain/statistiques/resume.js";
import { exigerArtiste, sonDuProprietaire } from "../sons/acces.js";

import { dureeDe } from "./resumes.js";

import type { EcouteObservee, Pic } from "../../domain/statistiques/calculs.js";
import type { Resume } from "../../domain/statistiques/resume.js";
import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSons, Periode } from "../ports/depots.js";
import type { DependancesStatistiques } from "./resumes.js";

export interface FiltresStatistiques extends Periode {
  readonly versionId: IdVersion | null;
}

/** Contrat, ligne 75 (écran 3). */
export interface StatistiquesSon {
  readonly sonId: IdSon;
  readonly versionId: IdVersion | null;
  readonly periode: Periode;
  readonly resume: Resume;
  readonly retention: readonly { readonly positionMs: number; readonly part: number }[];
  readonly lecturesParPassage: { readonly pasMs: number; readonly valeurs: readonly number[] };
  readonly pic: Pic | null;
}

export function verifierPeriode(periode: Periode): void {
  if (periode.depuis !== null && periode.jusqua !== null && periode.depuis > periode.jusqua) {
    throw new FiltreInvalide("« depuis » doit précéder « jusqu_a ».");
  }
}

/** Seulement ce qui a été joué sur cette version ; une écoute qui ne l'a pas jouée disparaît. */
export function surLaVersion(
  ecoutes: readonly EcouteObservee[],
  versionId: IdVersion,
): readonly EcouteObservee[] {
  return ecoutes.flatMap((ecoute) => {
    const passages = ecoute.passages.filter((passage) => passage.versionId === versionId);
    return passages.length === 0 ? [] : [{ ...ecoute, passages }];
  });
}

/**
 * Contrat, ligne 75 (écran 3) : les chiffres d'un son, toutes versions ou une
 * seule, sur une période. Réservé à son artiste (404 pour les autres).
 */
export class LireStatistiquesSon {
  constructor(
    private readonly dependances: DependancesStatistiques & { readonly sons: DepotSons },
  ) {}

  async executer(
    identite: Identite,
    id: IdSon,
    filtres: FiltresStatistiques,
  ): Promise<StatistiquesSon> {
    const { sons, versions, statistiques } = this.dependances;
    // Ligne 70 sans 401 : sans session, la ressource privée n'existe pas (404) ;
    // un auditeur connecté reçoit le 403 du contrat (trouvé par le fuzzing, M7).
    if (identite.compte === null) throw new RessourceIntrouvable();
    exigerArtiste(identite, "Les statistiques sont réservées à l'artiste.");
    const son = await sonDuProprietaire(sons, identite, id);
    verifierPeriode(filtres);
    const periode = { depuis: filtres.depuis, jusqua: filtres.jusqua };
    if (filtres.versionId !== null) {
      const versionsDuSon = await versions.listerDuSon(son.id);
      if (!versionsDuSon.some((version) => version.id === filtres.versionId)) {
        throw new RessourceIntrouvable();
      }
    }
    const { versionId } = filtres;
    const [toutes, votes, dureeMs] = await Promise.all([
      statistiques.ecoutes([son.id], periode),
      versionId === null
        ? statistiques.votesParSon([son.id]).then((parSon) => parSon.get(son.id) ?? 0)
        : statistiques.votesParVersion(son.id).then((parVersion) => parVersion.get(versionId) ?? 0),
      dureeDe(versions, son),
    ]);
    const ecoutes = versionId === null ? toutes : surLaVersion(toutes, versionId);
    const valeurs = lecturesParTranche(ecoutes, dureeMs);
    return {
      sonId: son.id,
      versionId: filtres.versionId,
      periode,
      resume: resumer(ecoutes, dureeMs, votes),
      retention: retention(ecoutes, dureeMs),
      lecturesParPassage: { pasMs: PAS_MS, valeurs },
      pic: pic(valeurs, dureeMs),
    };
  }
}
