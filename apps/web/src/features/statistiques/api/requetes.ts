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

/** GET /sons/{id}/commentaires (ligne 66) : l'artiste voit tous les avis, marqués sur la timeline. */
export function useCommentairesDuSon(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["statistiques", "commentaires", toValue(id)] as const),
    queryFn: () =>
      appeler(
        client.GET("/sons/{id}/commentaires", {
          params: { path: { id: toValue(id) }, query: { limit: 100 } },
        }),
      ),
    retry: false,
    ...TOUJOURS_RELIRE,
  });
}

/** GET /sons/{id}/projets (ligne 35) : le projet vers lequel revenir. */
export function useProjetsDuSon(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["statistiques", "projets", toValue(id)] as const),
    queryFn: () =>
      appeler(client.GET("/sons/{id}/projets", { params: { path: { id: toValue(id) } } })),
    retry: false,
  });
}

/** GET /partages?cible_id=&actif=true (ligne 56) : combien de liens donnent encore accès au son. */
export function useLiensActifs(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["statistiques", "liens", toValue(id)] as const),
    queryFn: () =>
      appeler(
        client.GET("/partages", {
          params: { query: { cible_type: "son", cible_id: toValue(id), actif: true, limit: 1 } },
        }),
      ),
    retry: false,
  });
}

/** GET /sons (ligne 30) : les sons dont on peut lire les statistiques. */
export function useSonsPourStatistiques() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["statistiques", "sons"] as const,
    queryFn: () => appeler(client.GET("/sons", { params: { query: { limit: 50 } } })),
  });
}
