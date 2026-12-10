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

/** GET /sondages?statut=ouvert (ligne 68) : les sondages qu'un lien peut emporter. */
export function useSondagesOuverts() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["partages", "sondages-ouverts"] as const,
    queryFn: () =>
      appeler(client.GET("/sondages", { params: { query: { statut: "ouvert", limit: 50 } } })),
  });
}
