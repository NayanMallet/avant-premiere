import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { CreationSondage, FiltreSondages } from "../types";
import type { MaybeRefOrGetter } from "vue";

const cles = {
  tout: ["sondages"] as const,
  liste: (filtre: FiltreSondages) => [...cles.tout, "liste", filtre] as const,
  detail: (id: string) => [...cles.tout, "detail", id] as const,
  resultats: (id: string) => [...cles.tout, "resultats", id] as const,
};

/** Assez pour l'écran 14 d'un artiste ; au-delà, la pagination du contrat prend le relais. */
const LIMITE = 50;

/** Les votes arrivent des proches à tout moment : l'écran 14 relit toujours en s'ouvrant. */
const TOUJOURS_RELIRE = { staleTime: 0 } as const;

/** GET /sondages (ligne 68) : les sondages de l'artiste, filtrés par statut. */
export function useSondages(filtre: MaybeRefOrGetter<FiltreSondages>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.liste(toValue(filtre))),
    queryFn: () => {
      const statut = toValue(filtre);
      return appeler(
        client.GET("/sondages", {
          params: { query: { limit: LIMITE, ...(statut === "tous" ? {} : { statut }) } },
        }),
      );
    },
    placeholderData: keepPreviousData,
    ...TOUJOURS_RELIRE,
  });
}

/** GET /sondages/{id} (ligne 69) : les options d'un sondage. */
export function useSondage(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.detail(toValue(id))),
    queryFn: () => appeler(client.GET("/sondages/{id}", { params: { path: { id: toValue(id) } } })),
  });
}

/** GET /sondages/{id}/resultats (ligne 72) : toujours visibles par l'artiste. */
export function useResultats(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.resultats(toValue(id))),
    queryFn: () =>
      appeler(client.GET("/sondages/{id}/resultats", { params: { path: { id: toValue(id) } } })),
    ...TOUJOURS_RELIRE,
  });
}

/** POST /sondages (ligne 67). */
export function useCreerSondage() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: CreationSondage) => appeler(client.POST("/sondages", { body: corps })),
    onSuccess: () => cache.invalidateQueries({ queryKey: cles.tout }),
  });
}

/** POST /sondages/{id}/cloture (ligne 73) : « Clore maintenant ». */
export function useCloreSondage() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      appeler(client.POST("/sondages/{id}/cloture", { params: { path: { id } } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: cles.tout }),
  });
}

/** GET /sons (ligne 30) : les sons prêts, seuls à pouvoir entrer dans un sondage. */
export function useSonsPrets() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["sondages", "sons-prets"] as const,
    queryFn: async () => {
      const liste = await appeler(client.GET("/sons", { params: { query: { limit: LIMITE } } }));
      return liste.elements.filter((son) => son.statut === "pret");
    },
  });
}

/** GET /sons/{id}/versions (ligne 36) : les versions qu'une option peut opposer. */
export function useVersionsDuSon(sonId: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["sondages", "versions", toValue(sonId)] as const),
    queryFn: () =>
      appeler(client.GET("/sons/{id}/versions", { params: { path: { id: toValue(sonId) } } })),
    enabled: computed(() => toValue(sonId) !== ""),
  });
}

/**
 * Le son sur lequel porte un sondage : celui d'un extrait, ou celui d'une
 * version (GET /versions/{id}, ligne 39), puis son titre (GET /sons/{id}, ligne 31).
 */
export function useSonDuSondage(
  option: MaybeRefOrGetter<{ readonly sonId?: string; readonly versionId?: string } | undefined>,
) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => {
      const choix = toValue(option);
      return ["sondages", "son", choix?.sonId ?? choix?.versionId] as const;
    }),
    enabled: computed(() => toValue(option) !== undefined),
    staleTime: 60_000,
    queryFn: async (): Promise<{ id: string; titre: string } | null> => {
      const choix = toValue(option);
      let sonId = choix?.sonId;
      if (sonId === undefined && choix?.versionId !== undefined) {
        const version = await appeler(
          client.GET("/versions/{id}", { params: { path: { id: choix.versionId } } }),
        );
        sonId = version.sonId;
      }
      if (sonId === undefined) return null;
      const son = await appeler(client.GET("/sons/{id}", { params: { path: { id: sonId } } }));
      return { id: son.id, titre: son.titre };
    },
  });
}
