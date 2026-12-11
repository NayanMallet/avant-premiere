import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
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

/** GET /sondages/{id} (ligne 69) : le libellé du vote rappelé sur l'écran 16. */
export function useSondageDuVote(id: MaybeRefOrGetter<string | undefined>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["ecoute", "sondage", toValue(id)] as const),
    enabled: computed(() => toValue(id) !== undefined),
    retry: false,
    queryFn: () =>
      appeler(client.GET("/sondages/{id}", { params: { path: { id: toValue(id) ?? "" } } })),
  });
}

/** Ce qu'il faut pour « Garde tes sons » : POST /comptes en auditeur (ligne 1, écran 16). */
export interface DemandeGarderSons {
  readonly email: string;
  readonly prenom: string;
  readonly inviteId: string;
}

/**
 * Crée un compte auditeur rattaché à l'invité : ses écoutes, commentaires et
 * vote le suivent. Pas de mot de passe : un lien de connexion part par e-mail (202).
 */
export function useGarderMesSons() {
  const client = utiliserClientApi();
  return useMutation({
    mutationFn: ({ email, prenom, inviteId }: DemandeGarderSons) =>
      appeler(
        client.POST("/comptes", {
          body: { email, prenom, role: "auditeur", jetonInvite: inviteId },
        }),
      ),
  });
}

/**
 * PATCH /invites/moi (ligne 22) : « Changer » sur le bandeau de l'écran 5,
 * sous son prénom ou en anonyme. Le suivi du lien est mis à jour sur place.
 */
export function useChangerIdentite(jeton: MaybeRefOrGetter<string>) {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: { prenom: string; anonyme: false } | { anonyme: true }) =>
      appeler(client.PATCH("/invites/moi", { body: corps })),
    onSuccess: async (invite) => {
      cache.setQueryData<EtatLien>(["lien", toValue(jeton)], (etat) =>
        etat?.etat === "ouvert" && etat.partage.suivi !== null
          ? {
              ...etat,
              partage: {
                ...etat.partage,
                suivi: { ...etat.partage.suivi, prenom: invite.prenom, anonyme: invite.anonyme },
              },
            }
          : etat,
      );
      // Le choix sert aussi sous le lecteur (« Ton avis ») : on le relit.
      await cache.invalidateQueries({ queryKey: ["avis", "invite", toValue(jeton)] });
    },
  });
}
