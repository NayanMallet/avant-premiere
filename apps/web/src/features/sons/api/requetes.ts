import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { usePreferences } from "@/shared/api/preferences";
import { appeler } from "@/shared/api/probleme";

import type { TypeAudio } from "../format";
import type { FiltresSons, ModificationSon, Son, SonDuProjet, VersionListee } from "../types";
import type { MaybeRefOrGetter } from "vue";

/** Clés de requête du domaine « sons », centralisées. */
const clesSons = {
  tout: ["sons"] as const,
  liste: (filtres: FiltresSons) => [...clesSons.tout, "liste", filtres] as const,
  son: (id: string) => [...clesSons.tout, "son", id] as const,
  versions: (id: string) => [...clesSons.tout, "son", id, "versions"] as const,
};

/** Rafraîchit la liste tant qu'un traitement (conversion, forme d'onde) est en cours. */
const INTERVALLE_SUIVI_MS = 2000;

function enTraitement(statuts: readonly { statut: string }[]): boolean {
  return statuts.some((element) => element.statut === "en_traitement");
}

/** GET /sons (contrat, ligne 30 ; écran 6). */
export function useSons(filtres: MaybeRefOrGetter<FiltresSons>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => clesSons.liste(toValue(filtres))),
    queryFn: () => {
      const { visibilite, q, tri, page, limit } = toValue(filtres);
      return appeler(
        client.GET("/sons", {
          params: {
            query: {
              ...(visibilite === undefined ? {} : { visibilite }),
              ...(q === undefined || q === "" ? {} : { q }),
              ...(tri === undefined ? {} : { tri }),
              ...(page === undefined ? {} : { page }),
              ...(limit === undefined ? {} : { limit }),
            },
          },
        }),
      );
    },
    placeholderData: keepPreviousData,
    refetchInterval: (requete) =>
      enTraitement(requete.state.data?.elements ?? []) ? INTERVALLE_SUIVI_MS : false,
  });
}

/** GET /projets (ligne 46) : les EP et albums mêlés aux sons de l'écran 6. */
export function useProjetsDeLaBibliotheque() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: [...clesSons.tout, "projets"] as const,
    queryFn: () =>
      appeler(client.GET("/projets", { params: { query: { limit: 50, tri: "-creeLe" } } })),
  });
}

/** GET /projets/{id}/sons (ligne 49) : les premiers sons d'une carte de projet. */
export function useSonsDuProjet(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => [...clesSons.tout, "projet", toValue(id)] as const),
    queryFn: async (): Promise<readonly SonDuProjet[]> => {
      const liste = await appeler(
        client.GET("/projets/{id}/sons", { params: { path: { id: toValue(id) } } }),
      );
      return liste.elements;
    },
  });
}

/** GET /sons/{id} (ligne 31). */
export function useSon(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => clesSons.son(toValue(id))),
    queryFn: () => appeler(client.GET("/sons/{id}", { params: { path: { id: toValue(id) } } })),
    refetchInterval: (requete) =>
      requete.state.data?.statut === "en_traitement" ? INTERVALLE_SUIVI_MS : false,
  });
}

/** GET /sons/{id}/versions (ligne 36), suivi tant qu'une version est en traitement. */
export function useVersions(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => clesSons.versions(toValue(id))),
    queryFn: async (): Promise<readonly VersionListee[]> => {
      const liste = await appeler(
        client.GET("/sons/{id}/versions", { params: { path: { id: toValue(id) } } }),
      );
      return liste.elements;
    },
    refetchInterval: (requete) =>
      enTraitement(requete.state.data ?? []) ? INTERVALLE_SUIVI_MS : false,
  });
}

/** Invalide tout ce qui concerne les sons : liste, détail et versions. */
function useInvalidation() {
  const cache = useQueryClient();
  return () => cache.invalidateQueries({ queryKey: clesSons.tout });
}

/**
 * Envoi brut d'un fichier : openapi-fetch sérialise en JSON par défaut, on
 * lui passe le fichier tel quel avec son type.
 */
function corpsBrut(fichier: Blob, type: string) {
  return {
    body: fichier as unknown as string,
    bodySerializer: (corps: unknown) => corps as BodyInit,
    headers: { "content-type": type },
  };
}

/**
 * POST /sons (ligne 29) puis PUT /versions/{id}/audio (ligne 38) : un fichier
 * devient un son. La visibilité vient des préférences (écran 12) ; l'API
 * complète le reste (genre, commentaires, votes, téléchargement).
 */
export function useImporterSon() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  const preferences = usePreferences();
  return useMutation({
    mutationFn: async (demande: { titre: string; fichier: File; type: TypeAudio }) => {
      const visibilite = preferences.data.value?.nouveauxSons.visibilite ?? "privee";
      const son = await appeler(
        client.POST("/sons", { body: { titre: demande.titre, visibilite } }),
      );
      await appeler(
        client.PUT("/versions/{id}/audio", {
          params: { path: { id: son.versionPrincipale.id } },
          ...corpsBrut(demande.fichier, demande.type),
        }),
      );
      return son;
    },
    onSettled: invalider,
  });
}

/** PATCH /sons/{id} (ligne 32). */
export function useModifierSon() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (demande: { id: string; modification: ModificationSon }) =>
      appeler(
        client.PATCH("/sons/{id}", {
          params: { path: { id: demande.id } },
          body: demande.modification,
        }),
      ),
    onSuccess: (son: Son) => {
      cache.setQueryData(clesSons.son(son.id), son);
    },
    onSettled: invalider,
  });
}

/** DELETE /sons/{id} (ligne 33). */
export function useSupprimerSon() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => appeler(client.DELETE("/sons/{id}", { params: { path: { id } } })),
    onSuccess: (_rien, id) => {
      cache.removeQueries({ queryKey: clesSons.son(id) });
      return cache.invalidateQueries({ queryKey: clesSons.tout });
    },
  });
}

/** PUT /sons/{id}/pochette (ligne 34). */
export function useDeposerPochette() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (demande: { id: string; image: Blob }) =>
      appeler(
        client.PUT("/sons/{id}/pochette", {
          params: { path: { id: demande.id } },
          ...corpsBrut(demande.image, demande.image.type),
        }),
      ),
    onSettled: invalider,
  });
}

/** POST /sons/{id}/versions (ligne 37) puis l'envoi de son fichier. */
export function useAjouterVersion() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: async (demande: {
      sonId: string;
      libelle: string;
      fichier: File;
      type: TypeAudio;
    }) => {
      const version = await appeler(
        client.POST("/sons/{id}/versions", {
          params: { path: { id: demande.sonId } },
          body: { libelle: demande.libelle },
        }),
      );
      try {
        await appeler(
          client.PUT("/versions/{id}/audio", {
            params: { path: { id: version.id } },
            ...corpsBrut(demande.fichier, demande.type),
          }),
        );
      } catch (erreur) {
        // Fichier refusé (durée, format) : la version vide n'a pas de sens, on la retire.
        await client.DELETE("/versions/{id}", { params: { path: { id: version.id } } });
        throw erreur;
      }
      return version;
    },
    onSettled: invalider,
  });
}

/** PUT /versions/{id}/audio (ligne 38) sur une version existante : remplacer son fichier (R7). */
export function useRemplacerAudio() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (demande: { versionId: string; fichier: File; type: TypeAudio }) =>
      appeler(
        client.PUT("/versions/{id}/audio", {
          params: { path: { id: demande.versionId } },
          ...corpsBrut(demande.fichier, demande.type),
        }),
      ),
    onSettled: invalider,
  });
}

/** PATCH /versions/{id} (ligne 40) : renommer une version. */
export function useRenommerVersion() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (demande: { versionId: string; libelle: string }) =>
      appeler(
        client.PATCH("/versions/{id}", {
          params: { path: { id: demande.versionId } },
          body: { libelle: demande.libelle },
        }),
      ),
    onSettled: invalider,
  });
}

/** DELETE /versions/{id} (ligne 41). */
export function useSupprimerVersion() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (versionId: string) =>
      appeler(client.DELETE("/versions/{id}", { params: { path: { id: versionId } } })),
    onSettled: invalider,
  });
}

/** PUT /sons/{id}/ordre-versions (ligne 42). */
export function useOrdonnerVersions() {
  const client = utiliserClientApi();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (demande: { sonId: string; versions: string[] }) =>
      appeler(
        client.PUT("/sons/{id}/ordre-versions", {
          params: { path: { id: demande.sonId } },
          body: { versions: demande.versions },
        }),
      ),
    onSettled: invalider,
  });
}

/**
 * GET /sons/{id}/comparaison (ligne 76, écrans 3 et 9) : écoutes, votes et
 * écoute complète de chaque version, sous ses commandes.
 */
export function useComparaisonVersions(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => [...clesSons.son(toValue(id)), "comparaison"] as const),
    // La réponse se garde 60 s dans le navigateur (private, max-age=60) : lue ici
    // pendant qu'une version se prépare, elle masquerait la nouvelle aux statistiques.
    queryFn: () =>
      appeler(
        client.GET("/sons/{id}/comparaison", {
          params: { path: { id: toValue(id) } },
          cache: "no-store",
        }),
      ),
    retry: false,
  });
}
