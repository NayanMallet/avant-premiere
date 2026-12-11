import type { CorpsReponse } from "../contrat/types.js";
import type { SonDetaille, Version, VersionDetaillee, VueResumeSon } from "@avant-premiere/core";

const V1 = "/v1";

function dateOuNull(date: Date | null): string | null {
  return date === null ? null : date.toISOString();
}

export function presenterSon(detail: SonDetaille): CorpsReponse<"lireSon", 200> {
  const { son, artiste } = detail;
  return {
    id: son.id,
    artiste: { slug: artiste.slug, nomScene: artiste.nomScene },
    titre: son.titre,
    dureeMs: detail.dureeMs,
    visibilite: son.visibilite,
    publieLe: dateOuNull(son.publieLe),
    slug: son.slug,
    statut: detail.statut,
    genre: son.genre,
    tags: [...son.tags],
    description: son.description,
    artistes: [...son.artistes],
    sections: son.sections.map((section) => ({ ...section })),
    commentairesAutorises: son.commentairesAutorises,
    votesAutorises: son.votesAutorises,
    telechargementAutorise: son.telechargementAutorise,
    tempo: son.tempo,
    tonalite: son.tonalite,
    enregistreLe: son.enregistreLe,
    credits: son.credits,
    paroles: son.paroles,
    pochetteUrl: detail.pochette?.url ?? null,
    versionPrincipaleId: son.versionPrincipaleId,
    versions: detail.versions.map((version) => ({
      id: version.id,
      libelle: version.libelle,
      dureeMs: version.dureeMs,
    })),
    creeLe: son.creeLe.toISOString(),
    liens: {
      self: { href: `${V1}/sons/${son.id}` },
      versions: { href: `${V1}/sons/${son.id}/versions` },
      ajouterVersion: { href: `${V1}/sons/${son.id}/versions`, methode: "POST" },
      pochette: { href: `${V1}/sons/${son.id}/pochette`, methode: "PUT" },
      commentaires: { href: `${V1}/sons/${son.id}/commentaires` },
      statistiques: { href: `${V1}/sons/${son.id}/statistiques` },
    },
  };
}

export function presenterResumeSon(
  resume: VueResumeSon,
): CorpsReponse<"listerSons", 200>["elements"][number] {
  return {
    pochetteUrl: resume.pochette?.url ?? null,
    id: resume.son.id,
    titre: resume.son.titre,
    statut: resume.statut,
    visibilite: resume.son.visibilite,
    dureeMs: resume.dureeMs,
    versions: resume.versions,
    creeLe: resume.son.creeLe.toISOString(),
    apercu: presenterApercu(resume.apercu),
  };
}

function presenterApercu(
  apercu: VueResumeSon["apercu"],
): CorpsReponse<"listerSons", 200>["elements"][number]["apercu"] {
  const { projet } = apercu;
  return {
    ecoutes: apercu.ecoutes,
    commentaires: apercu.commentaires,
    tauxEcouteComplete: apercu.tauxEcouteComplete,
    pic: apercu.pic,
    formeOndeUrl: apercu.formeOnde?.url ?? null,
    projet: projet === null ? null : { id: projet.id, titre: projet.titre, type: projet.type },
  };
}

export function lienAudio(version: Version): { href: string; methode: "PUT" } {
  return { href: `${V1}/versions/${version.id}/audio`, methode: "PUT" };
}

export function presenterVersion(detail: VersionDetaillee): CorpsReponse<"lireVersion", 200> {
  const { version } = detail;
  return {
    id: version.id,
    sonId: version.sonId,
    libelle: version.libelle,
    principale: detail.principale,
    statut: version.statut,
    dureeMs: version.dureeMs,
    formeOndeUrl: detail.formeOnde?.url ?? null,
    ecouteUrl: detail.ecoute?.url ?? null,
    ajouteeLe: version.ajouteeLe.toISOString(),
  };
}

export function presenterVersionListee(
  version: Version,
  principaleId: string,
): CorpsReponse<"listerVersions", 200>["elements"][number] {
  return {
    id: version.id,
    libelle: version.libelle,
    principale: version.id === principaleId,
    dureeMs: version.dureeMs,
    statut: version.statut,
  };
}

export const cheminVersion = (version: Pick<Version, "id">): string =>
  `${V1}/versions/${version.id}`;
export const cheminSon = (id: string): string => `${V1}/sons/${id}`;
