import { useQuery } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "./client";
import { appeler } from "./probleme";

import type { FormeOndeJson } from "@/shared/lib/forme-onde";
import type { UseQueryReturnType } from "@tanstack/vue-query";
import type { MaybeRefOrGetter } from "vue";

/**
 * GET /versions/{id} (ligne 39) puis le JSON de sa forme d'onde, par son URL
 * signée : la frise du lecteur en tire ses barres. null tant qu'il n'y en a pas
 * (worker en retard, stockage sans CORS) : la frise garde alors son motif.
 */
export function useFormeOnde(
  versionId: MaybeRefOrGetter<string>,
): UseQueryReturnType<FormeOndeJson | null, Error> {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["ecoute", "forme-onde", toValue(versionId)] as const),
    enabled: computed(() => toValue(versionId) !== ""),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
    queryFn: async (): Promise<FormeOndeJson | null> => {
      const version = await appeler(
        client.GET("/versions/{id}", { params: { path: { id: toValue(versionId) } } }),
      );
      if (version.formeOndeUrl === null) return null;
      const reponse = await fetch(version.formeOndeUrl);
      if (!reponse.ok) return null;
      return (await reponse.json()) as FormeOndeJson;
    },
  });
}
