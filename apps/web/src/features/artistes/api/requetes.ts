import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";

import type { ModificationArtiste } from "../types";
import type { MaybeRefOrGetter } from "vue";

const cles = {
  artiste: (slug: string) => ["artistes", slug] as const,
  sons: (slug: string) => ["artistes", slug, "sons"] as const,
};

/**
 * GET /artistes/{slug} (ligne 23) : la page publique, sans session. Avec le
 * jeton d'un partage, la page vue par cet invité (écart M7g).
 */
export function useArtiste(
  slug: MaybeRefOrGetter<string | undefined>,
  jeton?: MaybeRefOrGetter<string | undefined>,
) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => [...cles.artiste(toValue(slug) ?? ""), toValue(jeton) ?? null]),
    queryFn: () => {
      const leJeton = toValue(jeton);
      return appeler(
        client.GET("/artistes/{slug}", {
          params: {
            path: { slug: toValue(slug) ?? "" },
            ...(leJeton === undefined ? {} : { query: { jeton: leJeton } }),
          },
        }),
      );
    },
    enabled: computed(() => toValue(slug) !== undefined),
    retry: false,
  });
}

/** GET /artistes/{slug}/sons (ligne 24) : les sons publiés, les plus récents d'abord. */
export function useSonsArtiste(slug: MaybeRefOrGetter<string | undefined>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => cles.sons(toValue(slug) ?? "")),
    queryFn: () =>
      appeler(
        client.GET("/artistes/{slug}/sons", {
          params: { path: { slug: toValue(slug) ?? "" }, query: { limit: 50 } },
        }),
      ),
    enabled: computed(() => toValue(slug) !== undefined),
    retry: false,
  });
}

/** PATCH /artistes/moi (ligne 26) : l'adresse peut changer, le compte est relu. */
export function useModifierProfil() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (modification: ModificationArtiste) =>
      appeler(client.PATCH("/artistes/moi", { body: modification })),
    onSuccess: async (artiste) => {
      cache.setQueryData([...cles.artiste(artiste.slug), null], artiste);
      await cache.invalidateQueries({ queryKey: ["compte"] });
    },
  });
}

/** PUT /artistes/moi/photo ou /banniere (lignes 27 et 28), le fichier tel quel. */
export function useRemplacerImage() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ image, fichier }: { image: "photo" | "banniere"; fichier: Blob }) => {
      const corps = {
        body: fichier as unknown as string,
        bodySerializer: (valeur: unknown) => valeur as BodyInit,
        headers: { "content-type": fichier.type },
      };
      return appeler(
        image === "photo"
          ? client.PUT("/artistes/moi/photo", corps)
          : client.PUT("/artistes/moi/banniere", corps),
      );
    },
    onSuccess: (artiste) => {
      cache.setQueryData([...cles.artiste(artiste.slug), null], artiste);
    },
  });
}

/**
 * Écran 11, vue de l'artiste : ses sons, projets et liens (lignes 30, 44 et
 * 56) pour les chiffres réservés et « Partagé avec tes proches ».
 */
export function useCoulissesDuProfil(actif: MaybeRefOrGetter<boolean>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["artistes", "coulisses"] as const,
    enabled: computed(() => toValue(actif)),
    queryFn: async () => {
      const [sons, projets, partages] = await Promise.all([
        appeler(client.GET("/sons", { params: { query: { limit: 50 } } })),
        appeler(client.GET("/projets", { params: { query: { limit: 50, tri: "-creeLe" } } })),
        appeler(client.GET("/partages", { params: { query: { limit: 50 } } })),
      ]);
      return { sons, projets, partages: partages.elements };
    },
  });
}
