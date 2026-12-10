import { useQuery } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { MaybeRefOrGetter } from "vue";

/** Les chiffres bougent à chaque écoute : l'écran 3 relit en s'ouvrant. */
const TOUJOURS_RELIRE = { staleTime: 0 } as const;

/** GET /sons/{id} (ligne 31) : titre, versions et sections du son. */
export function useSonStatistiques(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["statistiques", "son", toValue(id)] as const),
    queryFn: () => appeler(client.GET("/sons/{id}", { params: { path: { id: toValue(id) } } })),
  });
}

/** GET /sons/{id}/statistiques (ligne 75), toutes versions ou une seule. */
export function useStatistiquesSon(
  id: MaybeRefOrGetter<string>,
  versionId: MaybeRefOrGetter<string>,
) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(
      () => ["statistiques", "chiffres", toValue(id), toValue(versionId)] as const,
    ),
    queryFn: () => {
      const version = toValue(versionId);
      return appeler(
        client.GET("/sons/{id}/statistiques", {
          params: {
            path: { id: toValue(id) },
            query: version === "" ? {} : { version_id: version },
          },
        }),
      );
    },
    ...TOUJOURS_RELIRE,
  });
}

/** GET /sons/{id}/comparaison (ligne 76) : les versions côte à côte. */
export function useComparaison(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["statistiques", "comparaison", toValue(id)] as const),
    queryFn: () =>
      appeler(client.GET("/sons/{id}/comparaison", { params: { path: { id: toValue(id) } } })),
    ...TOUJOURS_RELIRE,
  });
}
