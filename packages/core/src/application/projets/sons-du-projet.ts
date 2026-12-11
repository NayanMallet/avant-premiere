import { SonInconnu } from "../../domain/erreurs.js";
import { exigerDeverrouille, ordonnerListe } from "../../domain/projets/projet.js";
import { exigerCompte } from "../identite.js";
import { urlImage } from "../pochettes.js";
import { resumerSons } from "../statistiques/resumes.js";

import { projetDuProprietaire } from "./acces.js";

import type { Decision, EntreeListe, SonDuProjet } from "../../domain/projets/projet.js";
import type { Resume } from "../../domain/statistiques/resume.js";
import type { IdProjet, IdSon } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotProjets, DepotSons, DepotStatistiques, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Une ligne des écrans 2 et 10 : le son, sa décision et ses chiffres. */
export interface LigneSonDuProjet {
  readonly position: number;
  readonly sonId: IdSon;
  readonly titre: string;
  readonly decision: Decision;
  readonly resume: Resume;
  readonly pochette: UrlSignee | null;
}

interface Dependances {
  readonly projets: DepotProjets;
  readonly sons: DepotSons;
  readonly versions: DepotVersions;
  readonly statistiques: DepotStatistiques;
  readonly stockage: Pick<StockageFichiers, "urlSignee">;
}

async function lignes(
  dependances: Dependances,
  identite: Identite,
  sons: readonly SonDuProjet[],
): Promise<readonly LigneSonDuProjet[]> {
  const compte = exigerCompte(identite);
  const trouves = await dependances.sons.listerParIds(
    compte.id,
    sons.map((son) => son.sonId),
  );
  const resumes = await resumerSons(dependances, trouves, { depuis: null, jusqua: null });
  const parId = new Map(trouves.map((son) => [son.id, son]));
  const lignesTrouvees = await Promise.all(
    sons.map(async (ligne) => {
      const son = parId.get(ligne.sonId);
      const resume = resumes.get(ligne.sonId);
      if (son === undefined || resume === undefined) return null;
      const pochette = await urlImage(dependances.stockage, son.pochetteCle);
      return { ...ligne, titre: son.titre, resume, pochette };
    }),
  );
  return lignesTrouvees.filter((ligne) => ligne !== null);
}

/** Contrat, ligne 49 (écrans 2 et 10) : les sons du projet, dans l'ordre, avec leurs chiffres. */
export class ListerSonsDuProjet {
  constructor(private readonly dependances: Dependances) {}

  async executer(identite: Identite, id: IdProjet): Promise<readonly LigneSonDuProjet[]> {
    const projet = await projetDuProprietaire(this.dependances.projets, identite, id);
    const sons = await this.dependances.projets.listerSons(projet.id);
    return await lignes(this.dependances, identite, sons);
  }
}

/**
 * Contrat, ligne 50 : remplace la liste et les décisions. Refusé quand la
 * tracklist est validée (R8), ou si un son n'est pas à l'artiste (422).
 */
export class RemplacerSonsDuProjet {
  constructor(private readonly dependances: Dependances) {}

  async executer(
    identite: Identite,
    id: IdProjet,
    entrees: readonly EntreeListe[],
  ): Promise<readonly LigneSonDuProjet[]> {
    const { projets, sons } = this.dependances;
    const projet = await projetDuProprietaire(projets, identite, id);
    exigerDeverrouille(projet);
    const liste = ordonnerListe(entrees);
    const ids = liste.map((son) => son.sonId);
    const trouves = await sons.listerParIds(projet.artisteId, ids);
    if (trouves.length !== ids.length) throw new SonInconnu();
    await projets.remplacerSons(projet.id, liste);
    return await lignes(this.dependances, identite, liste);
  }
}
