import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { CreationProjet, CritereClassement, Decision } from "../types";
import type { MaybeRefOrGetter } from "vue";

const cles = {
  tout: ["projets"] as const,
  liste: () => [...cles.tout, "liste"] as const,
  detail: (id: string) => [...cles.tout, "detail", id] as const,
  sons: (id: string) => [...cles.tout, "sons", id] as const,
  classement: (id: string, critere: CritereClassement) =>
    [...cles.tout, "classement", id, critere] as const,
  statistiques: (id: string) => [...cles.tout, "statistiques", id] as const,
};

const LIMITE = 50;

/** Les chiffres changent à chaque écoute : l'écran 2 relit en s'ouvrant. */
const TOUJOURS_RELIRE = { staleTime: 0 } as const;

/** GET /projets (ligne 44). */
export function useProjets() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: cles.liste(),
    queryFn: () => appeler(client.GET("/projets", { params: { query: { limit: LIMITE } } })),
  });
}

/** GET /projets/{id} (ligne 45). */
export function useProjet(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.detail(toValue(id))),
    queryFn: () => appeler(client.GET("/projets/{id}", { params: { path: { id: toValue(id) } } })),
    enabled: computed(() => toValue(id) !== ""),
  });
}

/** GET /projets/{id}/sons (ligne 49) : sons, décisions et résumé des chiffres. */
export function useSonsDuProjet(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.sons(toValue(id))),
    queryFn: () =>
      appeler(client.GET("/projets/{id}/sons", { params: { path: { id: toValue(id) } } })),
    enabled: computed(() => toValue(id) !== ""),
    ...TOUJOURS_RELIRE,
  });
}

/** GET /projets/{id}/classement (ligne 51). */
export function useClassement(
  id: MaybeRefOrGetter<string>,
  critere: MaybeRefOrGetter<CritereClassement>,
) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.classement(toValue(id), toValue(critere))),
    queryFn: () =>
      appeler(
        client.GET("/projets/{id}/classement", {
          params: { path: { id: toValue(id) }, query: { critere: toValue(critere) } },
        }),
      ),
    ...TOUJOURS_RELIRE,
  });
}

/** GET /projets/{id}/statistiques (ligne 52). */
export function useStatistiquesProjet(id: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.statistiques(toValue(id))),
    queryFn: () =>
      appeler(client.GET("/projets/{id}/statistiques", { params: { path: { id: toValue(id) } } })),
    ...TOUJOURS_RELIRE,
  });
}

/** GET /sons (ligne 30) : la bibliothèque, d'où l'on ajoute des sons au projet. */
export function useBibliotheque() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["projets", "bibliotheque"] as const,
    queryFn: () => appeler(client.GET("/sons", { params: { query: { limit: LIMITE } } })),
  });
}

function useInvaliderProjets() {
  const cache = useQueryClient();
  return () => cache.invalidateQueries({ queryKey: cles.tout });
}

/** POST /projets (ligne 43), ou PATCH /projets/{id} (ligne 46) s'il existe déjà. */
export function useEnregistrerProjet() {
  const client = utiliserClientApi();
  const invalider = useInvaliderProjets();
  return useMutation({
    mutationFn: ({ id, corps }: { id: string | null; corps: CreationProjet }) =>
      id === null
        ? appeler(client.POST("/projets", { body: corps }))
        : appeler(client.PATCH("/projets/{id}", { params: { path: { id } }, body: corps })),
    onSuccess: invalider,
  });
}

/** PUT /projets/{id}/pochette (ligne 48) : l'image recadrée, en JPEG. */
export function useDeposerPochetteProjet() {
  const client = utiliserClientApi();
  const invalider = useInvaliderProjets();
  return useMutation({
    mutationFn: ({ id, image }: { id: string; image: Blob }) =>
      appeler(
        client.PUT("/projets/{id}/pochette", {
          params: { path: { id } },
          body: image as unknown as string,
          bodySerializer: (corps: unknown) => corps as BodyInit,
          headers: { "content-type": image.type },
        }),
      ),
    onSuccess: invalider,
  });
}

/** PUT /projets/{id}/sons (ligne 50) : la liste complète, dans l'ordre. */
export function useRemplacerSons() {
  const client = utiliserClientApi();
  const invalider = useInvaliderProjets();
  return useMutation({
    mutationFn: ({
      id,
      sons,
    }: {
      id: string;
      sons: readonly { sonId: string; decision: Decision }[];
    }) =>
      appeler(
        client.PUT("/projets/{id}/sons", {
          params: { path: { id } },
          body: { sons: sons.map((son) => ({ sonId: son.sonId, decision: son.decision })) },
        }),
      ),
    onSuccess: invalider,
  });
}

/** POST puis DELETE /projets/{id}/validation (lignes 53 et 54) : le verrou de la tracklist. */
export function useVerrou() {
  const client = utiliserClientApi();
  const invalider = useInvaliderProjets();
  return useMutation({
    mutationFn: async ({ id, valider }: { id: string; valider: boolean }) => {
      const options = { params: { path: { id } } };
      if (valider) await appeler(client.POST("/projets/{id}/validation", options));
      else await appeler(client.DELETE("/projets/{id}/validation", options));
    },
    onSuccess: invalider,
  });
}

/** DELETE /projets/{id} (ligne 47) : les sons restent dans la bibliothèque. */
export function useSupprimerProjet() {
  const client = utiliserClientApi();
  const invalider = useInvaliderProjets();
  return useMutation({
    mutationFn: (id: string) =>
      appeler(client.DELETE("/projets/{id}", { params: { path: { id } } })),
    onSuccess: invalider,
  });
}

/** GET /projets?limit=2 (ligne 44) : les deux derniers projets, sous la navigation du studio. */
export function useProjetsRecents() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: [...cles.liste(), "recents"] as const,
    queryFn: () =>
      appeler(client.GET("/projets", { params: { query: { limit: 2, tri: "-creeLe" } } })),
  });
}

/**
 * GET /sons, /projets et /partages (lignes 30, 44 et 56), un élément chacun :
 * où en est l'artiste, pour l'accueil du studio.
 */
export function usePremiersPas() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: [...cles.liste(), "premiers-pas"] as const,
    queryFn: async () => {
      const [sons, projets, partages] = await Promise.all([
        appeler(client.GET("/sons", { params: { query: { limit: 1 } } })),
        appeler(client.GET("/projets", { params: { query: { limit: 1, tri: "-creeLe" } } })),
        appeler(client.GET("/partages", { params: { query: { limit: 1 } } })),
      ]);
      return {
        sons: sons.pagination.total,
        projet: projets.elements[0] ?? null,
        partages: partages.pagination.total,
      };
    },
  });
}
