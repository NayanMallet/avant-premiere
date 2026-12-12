import type { CorpsReponse } from "../contrat/types.js";
import type {
  CibleOuverte,
  DemandeLien,
  SonEcoutable,
  VueEcoute,
  VuePartage,
  VuePartageOuvert,
  VueSuivi,
} from "@avant-premiere/core";

/** La forme écrite d'une date facultative du contrat. */
function dateOuNull(date: Date | null): string | null {
  return date === null ? null : date.toISOString();
}

export const cheminPartage = (jeton: string): string => `/v1/partages/${encodeURIComponent(jeton)}`;

export const cheminEcoute = (id: string): string => `/v1/ecoutes/${id}`;

export function presenterPartage({
  partage,
  jeton,
  url,
  statut,
}: VuePartage): CorpsReponse<"creerPartage", 201> {
  return {
    jeton,
    url,
    cible: partage.cible,
    sondageId: partage.sondageId,
    expireLe: dateOuNull(partage.expireLe),
    ecoutesMax: partage.ecoutesMax,
    ecoutesUtilisees: partage.ecoutesUtilisees,
    commentairesAutorises: partage.commentairesAutorises,
    anonymatAutorise: partage.anonymatAutorise,
    aveugle: partage.aveugle,
    statut,
  };
}

export function presenterPartageResume({
  partage,
  jeton,
  statut,
}: VuePartage): CorpsReponse<"listerPartages", 200>["elements"][number] {
  return { jeton, cible: partage.cible, statut, ecoutesUtilisees: partage.ecoutesUtilisees };
}

type CibleOuverteContrat = CorpsReponse<"ouvrirPartage", 200>["cible"];

/** Un son tel que le proche le voit : titre, durée de la principale, versions prêtes. */
/** Écart M7f : le nombre de commentaires du son, null là où le lien ne les ouvre pas. */
type ComptesCommentaires = VuePartageOuvert["commentaires"];

function presenterSonOuvert(
  { son, dureeMs, versions, pochette }: SonEcoutable,
  commentaires: ComptesCommentaires,
) {
  return {
    id: son.id,
    titre: son.titre,
    dureeMs,
    versions: versions.map((version) => ({ id: version.id, libelle: version.libelle })),
    pochetteUrl: pochette?.url ?? null,
    commentaires:
      commentaires === null || !son.commentairesAutorises ? null : (commentaires.get(son.id) ?? 0),
  };
}

function presenterCible(
  cible: CibleOuverte,
  commentaires: ComptesCommentaires,
): CibleOuverteContrat {
  const corps =
    cible.type === "son"
      ? { type: "son", ...presenterSonOuvert(cible, commentaires) }
      : {
          type: "projet",
          id: cible.projet.id,
          titre: cible.projet.titre,
          typeProjet: cible.projet.type,
          pochetteUrl: cible.pochette?.url ?? null,
          sons: cible.sons.map((son) => presenterSonOuvert(son, commentaires)),
        };
  // openapi-typescript type le discriminant d'après le nom du schéma (CibleSon) au lieu de
  // sa constante « son » : le schéma, lui, attend « son », vérifié par les tests de contrat.
  return corps as unknown as CibleOuverteContrat;
}

/** Où commenter : le son du lien, ou, pour un projet, un gabarit à compléter par le son écouté. */
function lienCommentaires(vue: VuePartageOuvert): { readonly href: string } | undefined {
  const { partage, cible } = vue;
  if (!partage.commentairesAutorises) return undefined;
  if (cible.type === "projet") return { href: "/v1/sons/{sonId}/commentaires" };
  return cible.son.commentairesAutorises
    ? { href: `/v1/sons/${cible.son.id}/commentaires` }
    : undefined;
}

/** Ligne 57 : ce que voit le proche, avec les liens hypermédia pour écouter et commenter. */
export function presenterPartageOuvert(
  vue: VuePartageOuvert,
  suivi: VueSuivi | null,
): CorpsReponse<"ouvrirPartage", 200> {
  const { partage, artiste } = vue;
  const commentaires = lienCommentaires(vue);
  return {
    artiste: { slug: artiste.slug, nomScene: artiste.nomScene },
    cible: presenterCible(vue.cible, vue.commentaires),
    expireLe: dateOuNull(partage.expireLe),
    aveugle: partage.aveugle,
    anonymatAutorise: partage.anonymatAutorise,
    commentairesAutorises: partage.commentairesAutorises,
    liens: {
      ecouter: { href: "/v1/ecoutes", methode: "POST" },
      ...(commentaires === undefined ? {} : { commentaires }),
      ...(partage.sondageId === null
        ? {}
        : { sondage: { href: `/v1/sondages/${partage.sondageId}` } }),
    },
    sondage:
      vue.sondage === null
        ? null
        : {
            id: vue.sondage.sondage.id,
            question: vue.sondage.sondage.question,
            statut: vue.sondage.statut,
            clotureLe: dateOuNull(vue.sondage.sondage.clotureLe),
          },
    suivi: suivi === null ? null : { ...suivi, sons: [...suivi.sons] },
  };
}

export function presenterDemande(
  demande: DemandeLien,
): CorpsReponse<"listerDemandesLien", 200>["elements"][number] {
  return {
    id: demande.id,
    prenom: demande.prenom,
    email: demande.email,
    demandeeLe: demande.demandeeLe.toISOString(),
  };
}

/** Lignes 61 à 63 : l'écoute, son URL de lecture et le gabarit des segments. */
export function presenterEcoute({ ecoute, flux }: VueEcoute): CorpsReponse<"lireEcoute", 200> {
  return {
    id: ecoute.id,
    sonId: ecoute.sonId,
    versionId: ecoute.versionId,
    positionMs: ecoute.positionMs,
    ouverteLe: ecoute.ouverteLe.toISOString(),
    flux: { url: flux.url, expireLe: flux.expireLe.toISOString() },
    segmentSuivant: ecoute.segmentSuivant,
    liens: {
      self: { href: cheminEcoute(ecoute.id) },
      segments: { href: `${cheminEcoute(ecoute.id)}/segments/{numero}`, methode: "PUT" },
    },
  };
}
