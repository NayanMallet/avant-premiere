import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { CibleLien, CreationPartage } from "../types";
import type { MaybeRefOrGetter } from "vue";

const clesPartages = {
  tout: ["partages"] as const,
  de: (cible: CibleLien) => [...clesPartages.tout, cible.type, cible.id] as const,
};

/** GET /partages?cible_type=&cible_id= (ligne 56) : les liens d'un son ou d'un projet. */
export function usePartagesDe(cible: MaybeRefOrGetter<CibleLien>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => clesPartages.de(toValue(cible))),
    queryFn: () => {
      const { type, id } = toValue(cible);
      return appeler(
        client.GET("/partages", {
          params: { query: { cible_type: type, cible_id: id, limit: 50 } },
        }),
      );
    },
  });
}

/** POST /partages (ligne 55). */
export function useCreerPartage() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: CreationPartage) => appeler(client.POST("/partages", { body: corps })),
    onSuccess: () => cache.invalidateQueries({ queryKey: clesPartages.tout }),
  });
}

/** POST /partages/{jeton}/revocation (ligne 58). */
export function useRevoquerPartage() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (jeton: string) =>
      appeler(
        client.POST("/partages/{jeton}/revocation", {
          params: { path: { jeton } },
          body: {},
        }),
      ),
    onSuccess: () => cache.invalidateQueries({ queryKey: clesPartages.tout }),
  });
}

/**
 * DELETE /partages/{jeton} (ligne 87, v1.2) : retire de la liste un lien qui
 * ne donne plus accès ; ses écoutes restent dans les statistiques (ADR 0027).
 */
export function useSupprimerPartage() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (jeton: string) =>
      appeler(client.DELETE("/partages/{jeton}", { params: { path: { jeton } } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: clesPartages.tout }),
  });
}

/** GET /sondages?statut=ouvert (ligne 68) : les sondages qu'un lien peut emporter. */
export function useSondagesOuverts() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["partages", "sondages-ouverts"] as const,
    queryFn: () =>
      appeler(client.GET("/sondages", { params: { query: { statut: "ouvert", limit: 50 } } })),
  });
}

/** GET /partages (ligne 56) : tous les liens de l'artiste, les plus récents d'abord. */
export function useTousLesPartages() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: [...clesPartages.tout, "liste"] as const,
    queryFn: () => appeler(client.GET("/partages", { params: { query: { limit: 50 } } })),
  });
}

/** GET /sons et GET /projets (lignes 30 et 44) : de quoi nommer les liens et en créer un. */
export function useCiblesDuStudio() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["partages", "cibles"] as const,
    queryFn: async () => {
      const [sons, projets] = await Promise.all([
        appeler(client.GET("/sons", { params: { query: { limit: 50 } } })),
        appeler(client.GET("/projets", { params: { query: { limit: 50 } } })),
      ]);
      return { sons: sons.elements, projets: projets.elements };
    },
  });
}
