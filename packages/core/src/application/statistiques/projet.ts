import { classer, resumerProjet } from "../../domain/statistiques/resume.js";
import { projetDuProprietaire } from "../projets/acces.js";

import { donneesDesSons } from "./resumes.js";
import { verifierPeriode } from "./statistiques-son.js";

import type {
  CritereClassement,
  EntreeClassement,
  Resume,
} from "../../domain/statistiques/resume.js";
import type { IdProjet } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotProjets, DepotSons, Periode } from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";
import type { DependancesStatistiques } from "./resumes.js";

interface Dependances extends DependancesStatistiques {
  readonly projets: DepotProjets;
  readonly sons: DepotSons;
}

/** Les sons d'un projet, hors écartés si demandé, avec leurs données. */
async function donneesDuProjet(
  dependances: Dependances,
  identite: Identite,
  id: IdProjet,
  options: { readonly periode: Periode; readonly sansEcartes: boolean },
): ReturnType<typeof donneesDesSons> {
  const { periode, sansEcartes } = options;
  const projet = await projetDuProprietaire(dependances.projets, identite, id);
  const liste = (await dependances.projets.listerSons(projet.id)).filter(
    (son) => !sansEcartes || son.decision !== "ecarte",
  );
  const sons = await dependances.sons.listerParIds(
    projet.artisteId,
    liste.map((son) => son.sonId),
  );
  const parId = new Map(sons.map((son) => [son.id, son]));
  const ordonnes = liste.flatMap((son) => parId.get(son.sonId) ?? []);
  return await donneesDesSons(dependances, ordonnes, periode);
}

export interface Classement {
  readonly projetId: IdProjet;
  readonly critere: CritereClassement;
  readonly elements: readonly EntreeClassement[];
  readonly calculeLe: Date;
}

/** Contrat, ligne 51 (écran 2) : les candidats et retenus du projet, classés. */
export class LireClassement {
  constructor(private readonly dependances: Dependances & { readonly horloge: Horloge }) {}

  async executer(
    identite: Identite,
    id: IdProjet,
    critere: CritereClassement,
  ): Promise<Classement> {
    const donnees = await donneesDuProjet(this.dependances, identite, id, {
      periode: { depuis: null, jusqua: null },
      sansEcartes: true,
    });
    return {
      projetId: id,
      critere,
      elements: classer(
        donnees.map((donnee) => ({ sonId: donnee.son.id, resume: donnee.resume })),
        critere,
      ),
      calculeLe: this.dependances.horloge.maintenant(),
    };
  }
}

export type StatistiquesProjet = { readonly projetId: IdProjet } & Pick<
  Resume,
  "ecoutes" | "auditeurs" | "auditeursAnonymes" | "tauxEcouteComplete" | "votes"
>;

/** Contrat, ligne 52 (écran 2) : les chiffres du projet entier, sur une période. */
export class LireStatistiquesProjet {
  constructor(private readonly dependances: Dependances) {}

  async executer(identite: Identite, id: IdProjet, periode: Periode): Promise<StatistiquesProjet> {
    verifierPeriode(periode);
    const donnees = await donneesDuProjet(this.dependances, identite, id, {
      periode,
      sansEcartes: false,
    });
    return { projetId: id, ...resumerProjet(donnees) };
  }
}
