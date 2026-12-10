import { useMutation, useQuery } from "@tanstack/vue-query";
import { computed, toValue } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler, ProblemeApi } from "@/shared/api/probleme";

import type { EtatLien, SlugIndisponible } from "../types";
import type { ClientApi } from "@/shared/api/client";
import type { MaybeRefOrGetter } from "vue";

const SLUGS_INDISPONIBLES = new Set<string>([
  "partage-expire",
  "partage-revoque",
  "ecoutes-max-atteint",
]);

interface CorpsIndisponible {
  readonly type?: string;
  readonly artiste?: { readonly nomScene?: string };
}

/** Un 410 du contrat (ligne 57) : le slug et le seul nom de l'artiste. */
function indisponible(corps: unknown): EtatLien | undefined {
  const probleme = corps as CorpsIndisponible | undefined;
  const slug = probleme?.type?.split("/").at(-1) ?? "";
  if (!SLUGS_INDISPONIBLES.has(slug)) return undefined;
  return {
    etat: "indisponible",
    slug: slug as SlugIndisponible,
    nomScene: probleme?.artiste?.nomScene ?? "L’artiste",
  };
}

/** GET /partages/{jeton} (ligne 57) : la cible, ou le 410 qui dit pourquoi le lien ne mène plus. */
async function ouvrirLien(client: ClientApi, jeton: string): Promise<EtatLien> {
  let resultat;
  try {
    resultat = await client.GET("/partages/{jeton}", { params: { path: { jeton } } });
  } catch {
    throw ProblemeApi.reseau();
  }
  const { data, error, response } = resultat;
  if (data !== undefined) return { etat: "ouvert", partage: data };
  if (response.status === 404) return { etat: "inconnu" };
  const etat = response.status === 410 ? indisponible(error) : undefined;
  if (etat !== undefined) return etat;
  throw ProblemeApi.depuisReponse(error, response.status);
}

export function useLien(jeton: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["lien", toValue(jeton)] as const),
    queryFn: () => ouvrirLien(client, toValue(jeton)),
    // Un GET ne compte rien, mais rien ne sert de le rejouer en arrière-plan.
    staleTime: Infinity,
  });
}

/** POST /partages/{jeton}/demandes (ligne 59, écran 13). */
export function useDemanderNouveauLien(jeton: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  return useMutation({
    mutationFn: (corps: { prenom: string; email: string }) =>
      appeler(
        client.POST("/partages/{jeton}/demandes", {
          params: { path: { jeton: toValue(jeton) } },
          body: corps,
        }),
      ),
  });
}
