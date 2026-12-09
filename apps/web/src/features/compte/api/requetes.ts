import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler, ProblemeApi } from "@/shared/api/probleme";

import type { Inscription } from "../schemas";
import type { ClientApi } from "@/shared/api/client";
import type { QueryClient } from "@tanstack/vue-query";

/** Clés de requête du domaine « compte », centralisées. */
export const clesCompte = {
  tout: ["compte"] as const,
  moi: () => [...clesCompte.tout, "moi"] as const,
};

function lireMonCompte(client: ClientApi) {
  return appeler(client.GET("/comptes/moi"));
}

/** Le compte connecté (GET /comptes/moi, ligne 6). */
export function useMonCompte() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: clesCompte.moi(),
    queryFn: () => lireMonCompte(client),
    retry: false,
  });
}

/**
 * Le compte connecté, ou null sans session : pour la garde du routeur, qui
 * tourne hors d'un composant.
 */
export async function compteConnecte(client: ClientApi, cache: QueryClient) {
  try {
    return await cache.query({
      queryKey: clesCompte.moi(),
      queryFn: () => lireMonCompte(client),
      staleTime: "static",
    });
  } catch (erreur) {
    if (erreur instanceof ProblemeApi && erreur.statut === 401) return null;
    throw erreur;
  }
}

/** POST /sessions (ligne 2). */
export function useConnexion() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (corps: { email: string; motDePasse: string }) =>
      appeler(client.POST("/sessions", { body: corps })),
    onSuccess: () => cache.invalidateQueries({ queryKey: clesCompte.tout }),
  });
}

/** POST /comptes (ligne 1) puis POST /sessions : l'artiste arrive connecté dans son studio. */
export function useInscription() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (inscription: Inscription) => {
      await appeler(
        client.POST("/comptes", {
          body: {
            email: inscription.email,
            prenom: inscription.nom,
            role: "artiste",
            motDePasse: inscription.motDePasse,
          },
        }),
      );
      return appeler(
        client.POST("/sessions", {
          body: { email: inscription.email, motDePasse: inscription.motDePasse },
        }),
      );
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: clesCompte.tout }),
  });
}

/** POST /sessions/liens (ligne 3) : toujours 202. */
export function useDemandeLienConnexion() {
  const client = utiliserClientApi();
  return useMutation({
    mutationFn: (corps: { email: string }) =>
      appeler(client.POST("/sessions/liens", { body: corps })),
  });
}

/** POST /sessions/liens/{jeton} (ligne 4). */
export function useUtiliserLienConnexion() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (jeton: string) =>
      appeler(client.POST("/sessions/liens/{jeton}", { params: { path: { jeton } } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: clesCompte.tout }),
  });
}

/** DELETE /sessions/courante (ligne 5). */
export function useDeconnexion() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: () => appeler(client.DELETE("/sessions/courante")),
    onSettled: () => {
      cache.removeQueries({ queryKey: clesCompte.tout });
    },
  });
}
