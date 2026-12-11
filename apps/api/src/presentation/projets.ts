import type { CorpsReponse } from "../contrat/types.js";
import type {
  Classement,
  LigneSonDuProjet,
  ProjetDetaille,
  ProjetDuSon,
  ResumeProjet,
  StatistiquesProjet,
  StatistiquesSon,
  UrlSignee,
  Validation,
  VersionComparee,
} from "@avant-premiere/core";

const V1 = "/v1";

export const cheminProjet = (id: string): string => `${V1}/projets/${id}`;

/** Ligne 45 : le projet, sa tracklist et ce que l'artiste peut en faire (HATEOAS). */
export function presenterProjet(detail: ProjetDetaille): CorpsReponse<"lireProjet", 200> {
  const { projet } = detail;
  const chemin = cheminProjet(projet.id);
  return {
    id: projet.id,
    titre: projet.titre,
    type: projet.type,
    sortiePrevueLe: projet.sortiePrevueLe,
    genre: projet.genre,
    description: projet.description,
    visibilite: projet.visibilite,
    ...(projet.placesVisees === null ? {} : { placesVisees: projet.placesVisees }),
    pochetteUrl: detail.pochette?.url ?? null,
    valide: projet.valideLe !== null,
    tracklist: [...detail.tracklist],
    creeLe: projet.creeLe.toISOString(),
    liens: {
      self: { href: chemin },
      sons: { href: `${chemin}/sons` },
      pochette: { href: `${chemin}/pochette`, methode: "PUT" },
      classement: { href: `${chemin}/classement` },
      statistiques: { href: `${chemin}/statistiques` },
      validation: {
        href: `${chemin}/validation`,
        methode: projet.valideLe === null ? "POST" : "DELETE",
      },
    },
  };
}

export function presenterResumeProjet(
  resume: ResumeProjet & { readonly pochette: UrlSignee | null },
): CorpsReponse<"listerProjets", 200>["elements"][number] {
  return {
    pochetteUrl: resume.pochette?.url ?? null,
    id: resume.projet.id,
    type: resume.projet.type,
    titre: resume.projet.titre,
    sons: resume.sons,
    placesVisees: resume.projet.placesVisees,
    valide: resume.projet.valideLe !== null,
    visibilite: resume.projet.visibilite,
    creeLe: resume.projet.creeLe.toISOString(),
  };
}

/** Ligne 49 : chaque son du projet, sa décision et le résumé de ses chiffres. */
export function presenterSonsDuProjet(
  lignes: readonly LigneSonDuProjet[],
): CorpsReponse<"listerSonsDuProjet", 200> {
  return {
    elements: lignes.map((ligne) => ({
      position: ligne.position,
      sonId: ligne.sonId,
      titre: ligne.titre,
      decision: ligne.decision,
      ecoutes: ligne.resume.ecoutes,
      tauxEcouteComplete: ligne.resume.tauxEcouteComplete,
      reecoutes: ligne.resume.reecoutes,
      votes: ligne.resume.votes,
      pochetteUrl: ligne.pochette?.url ?? null,
    })),
  };
}

export function presenterProjetsDuSon(
  projets: readonly ProjetDuSon[],
): CorpsReponse<"listerProjetsDuSon", 200> {
  return {
    elements: projets.map(({ projet, decision }) => ({
      id: projet.id,
      type: projet.type,
      titre: projet.titre,
      decision,
    })),
  };
}

export function presenterValidation(validation: Validation): CorpsReponse<"validerTracklist", 201> {
  const chemin = cheminProjet(validation.projetId);
  return {
    projetId: validation.projetId,
    valideLe: validation.valideLe.toISOString(),
    tracklist: [...validation.tracklist],
    liens: {
      projet: { href: chemin },
      deverrouiller: { href: `${chemin}/validation`, methode: "DELETE" },
    },
  };
}

export function presenterClassement(classement: Classement): CorpsReponse<"lireClassement", 200> {
  return {
    projetId: classement.projetId,
    critere: classement.critere,
    elements: classement.elements.map((entree) => ({
      rang: entree.rang,
      sonId: entree.sonId,
      score: entree.score,
      tauxEcouteComplete: entree.resume.tauxEcouteComplete,
      reecoutes: entree.resume.reecoutes,
      votes: entree.resume.votes,
    })),
    calculeLe: classement.calculeLe.toISOString(),
  };
}

export function presenterStatistiquesProjet(
  stats: StatistiquesProjet,
): CorpsReponse<"lireStatistiquesProjet", 200> {
  return { ...stats };
}

function dateOuNull(date: Date | null): string | null {
  return date === null ? null : date.toISOString();
}

/** Ligne 75 (écran 3). */
export function presenterStatistiquesSon(
  stats: StatistiquesSon,
): CorpsReponse<"lireStatistiquesSon", 200> {
  const { resume } = stats;
  return {
    sonId: stats.sonId,
    versionId: stats.versionId,
    periode: { depuis: dateOuNull(stats.periode.depuis), jusqua: dateOuNull(stats.periode.jusqua) },
    ecoutes: resume.ecoutes,
    auditeurs: resume.auditeurs,
    auditeursAnonymes: resume.auditeursAnonymes,
    tauxEcouteComplete: resume.tauxEcouteComplete,
    dureeMoyenneEcouteMs: resume.dureeMoyenneEcouteMs,
    retention: stats.retention.map((point) => ({ ...point })),
    lecturesParPassage: {
      pasMs: stats.lecturesParPassage.pasMs,
      valeurs: [...stats.lecturesParPassage.valeurs],
    },
    pic: stats.pic === null ? null : { ...stats.pic },
    assezDeDonnees: resume.assezDeDonnees,
  };
}

/** Ligne 76 (écrans 3 et 9). */
export function presenterComparaison(
  sonId: string,
  versions: readonly VersionComparee[],
): CorpsReponse<"comparerVersions", 200> {
  return {
    sonId,
    versions: versions.map((version) => ({
      versionId: version.versionId,
      libelle: version.libelle,
      ecoutes: version.resume.ecoutes,
      votes: version.resume.votes,
      tauxEcouteComplete: version.resume.tauxEcouteComplete,
      reecoutes: version.resume.reecoutes,
    })),
  };
}
