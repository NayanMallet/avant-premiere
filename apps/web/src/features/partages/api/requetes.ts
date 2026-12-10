import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { CreationPartage } from "../types";
import type { MaybeRefOrGetter } from "vue";

const clesPartages = {
  tout: ["partages"] as const,
  duSon: (sonId: string) => [...clesPartages.tout, "son", sonId] as const,
};

/** GET /partages?cible_type=son&cible_id= (ligne 56) : les liens d'un son. */
export function usePartagesDuSon(sonId: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => clesPartages.duSon(toValue(sonId))),
    queryFn: () =>
      appeler(
        client.GET("/partages", {
          params: { query: { cible_type: "son", cible_id: toValue(sonId), limit: 50 } },
        }),
      ),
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

/** GET /sondages?statut=ouvert (ligne 68) : les sondages qu'un lien peut emporter. */
export function useSondagesOuverts() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["partages", "sondages-ouverts"] as const,
    queryFn: () =>
      appeler(client.GET("/sondages", { params: { query: { statut: "ouvert", limit: 50 } } })),
  });
}
