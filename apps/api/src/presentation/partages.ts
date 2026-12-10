import type { CorpsReponse } from "../contrat/types.js";
import type { DemandeLien, VueEcoute, VuePartage, VuePartageOuvert } from "@avant-premiere/core";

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

/** Ligne 57 : ce que voit le proche, avec le lien hypermédia pour écouter. */
export function presenterPartageOuvert(vue: VuePartageOuvert): CorpsReponse<"ouvrirPartage", 200> {
  const { partage, artiste, son } = vue;
  const cible = {
    type: "son",
    id: son.id,
    titre: son.titre,
    dureeMs: vue.dureeMs,
    versions: vue.versions.map((version) => ({ id: version.id, libelle: version.libelle })),
  };
  return {
    artiste: { slug: artiste.slug, nomScene: artiste.nomScene },
    // openapi-typescript type le discriminant d'après le nom du schéma (CibleSon) au lieu de
    // sa constante « son » : le schéma, lui, attend « son », vérifié par les tests de contrat.
    cible: cible as unknown as CorpsReponse<"ouvrirPartage", 200>["cible"],
    expireLe: dateOuNull(partage.expireLe),
    aveugle: partage.aveugle,
    anonymatAutorise: partage.anonymatAutorise,
    commentairesAutorises: partage.commentairesAutorises,
    liens: {
      ecouter: { href: "/v1/ecoutes", methode: "POST" },
      ...(partage.commentairesAutorises && son.commentairesAutorises
        ? { commentaires: { href: `/v1/sons/${son.id}/commentaires` } }
        : {}),
      ...(partage.sondageId === null
        ? {}
        : { sondage: { href: `/v1/sondages/${partage.sondageId}` } }),
    },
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
