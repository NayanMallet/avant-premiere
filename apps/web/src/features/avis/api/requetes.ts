import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { MaybeRefOrGetter } from "vue";

const cles = {
  invite: (jeton: string) => ["avis", "invite", jeton] as const,
  commentaires: (sonId: string) => ["avis", "commentaires", sonId] as const,
  sondage: (id: string) => ["avis", "sondage", id] as const,
  resultats: (id: string) => ["avis", "resultats", id] as const,
};

/**
 * POST /invites (ligne 21) : l'identité de cet appareil pour ce partage.
 * L'appel est idempotent pour un appareil déjà reconnu : il rend le choix
 * « prénom ou anonyme » déjà fait, sans rien créer de plus.
 */
export function useInvite(jeton: MaybeRefOrGetter<string>, actif: MaybeRefOrGetter<boolean>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.invite(toValue(jeton))),
    queryFn: () => appeler(client.POST("/invites", { body: { jetonPartage: toValue(jeton) } })),
    enabled: computed(() => toValue(actif)),
    staleTime: Infinity,
  });
}

/** PATCH /invites/moi (ligne 22) : « sous ton prénom » ou « en anonyme ». */
export function useChoisirIdentite(jeton: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: { prenom: string; anonyme: false } | { anonyme: true }) =>
      appeler(client.PATCH("/invites/moi", { body: corps })),
    onSuccess: (invite) => cache.setQueryData(cles.invite(toValue(jeton)), invite),
  });
}

/** GET /sons/{id}/commentaires (ligne 66) : vides avant son propre avis (R4). */
export function useCommentaires(sonId: MaybeRefOrGetter<string>, actif: MaybeRefOrGetter<boolean>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.commentaires(toValue(sonId))),
    queryFn: () =>
      appeler(
        client.GET("/sons/{id}/commentaires", {
          params: { path: { id: toValue(sonId) }, query: { limit: 100 } },
        }),
      ),
    enabled: computed(() => toValue(actif)),
    // Les avis des autres arrivent à tout moment : relus à chaque retour sur la page.
    staleTime: 0,
  });
}

/** POST /sons/{id}/commentaires (ligne 65) : « commenter à 1:12 ». */
export function useCommenter(sonId: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: { positionMs: number; versionId: string; texte: string }) =>
      appeler(
        client.POST("/sons/{id}/commentaires", {
          params: { path: { id: toValue(sonId) } },
          body: corps,
        }),
      ),
    onSuccess: () => cache.invalidateQueries({ queryKey: cles.commentaires(toValue(sonId)) }),
  });
}

/** GET /sondages/{id} (ligne 69). */
export function useSondage(id: MaybeRefOrGetter<string>, actif: MaybeRefOrGetter<boolean>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.sondage(toValue(id))),
    queryFn: () => appeler(client.GET("/sondages/{id}", { params: { path: { id: toValue(id) } } })),
    enabled: computed(() => toValue(actif)),
  });
}

/** GET /sondages/{id}/resultats (ligne 72), seulement quand le lien est offert. */
export function useResultats(id: MaybeRefOrGetter<string>, actif: MaybeRefOrGetter<boolean>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.resultats(toValue(id))),
    queryFn: () =>
      appeler(client.GET("/sondages/{id}/resultats", { params: { path: { id: toValue(id) } } })),
    enabled: computed(() => toValue(actif)),
    staleTime: 0,
  });
}

/**
 * POST /sondages/{id}/votes (ligne 70) ou PUT /sondages/{id}/votes/moi
 * (ligne 71) : voter lève l'aveugle des commentaires (R4), d'où leur rechargement.
 */
export function useVoter(id: MaybeRefOrGetter<string>, sonId: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ optionId, changer }: { optionId: string; changer: boolean }) => {
      const params = { path: { id: toValue(id) } };
      return changer
        ? appeler(client.PUT("/sondages/{id}/votes/moi", { params, body: { optionId } }))
        : appeler(client.POST("/sondages/{id}/votes", { params, body: { optionId } }));
    },
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: cles.sondage(toValue(id)) }),
        cache.invalidateQueries({ queryKey: cles.resultats(toValue(id)) }),
        cache.invalidateQueries({ queryKey: cles.commentaires(toValue(sonId)) }),
      ]);
    },
  });
}
