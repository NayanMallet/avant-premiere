import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import { computed } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { CLE_PREFERENCES } from "@/shared/api/preferences";
import { appeler } from "@/shared/api/probleme";

import type { Preferences, PreferencesNotifications } from "../types";
import type { Ref } from "vue";

/** Clés de requête du domaine « réglages », centralisées. */
const clesReglages = {
  preferences: () => CLE_PREFERENCES,
  notifications: () => ["reglages", "notifications"] as const,
};

/** PUT /comptes/moi/preferences (ligne 12) : toujours l'objet entier. */
export function useRemplacerPreferences() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (preferences: Preferences) =>
      appeler(client.PUT("/comptes/moi/preferences", { body: preferences })),
    onSuccess: (enregistrees) => {
      cache.setQueryData(clesReglages.preferences(), enregistrees);
    },
  });
}

/** GET /comptes/moi/preferences-notifications (ligne 13). */
export function usePreferencesNotifications() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: clesReglages.notifications(),
    queryFn: () => appeler(client.GET("/comptes/moi/preferences-notifications")),
  });
}

/** PUT /comptes/moi/preferences-notifications (ligne 14). */
export function useRemplacerPreferencesNotifications() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (preferences: PreferencesNotifications) =>
      appeler(client.PUT("/comptes/moi/preferences-notifications", { body: preferences })),
    onSuccess: (enregistrees) => {
      cache.setQueryData(clesReglages.notifications(), enregistrees);
    },
  });
}

/** PATCH /comptes/moi (ligne 7) : la langue de l'interface. */
export function useChangerLangue() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (langue: "fr" | "en" | "es") =>
      appeler(client.PATCH("/comptes/moi", { body: { langue } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["compte"] }),
  });
}

/** PUT /comptes/moi/mot-de-passe (ligne 8) : les autres sessions sont fermées. */
export function useChangerMotDePasse() {
  const client = utiliserClientApi();
  return useMutation({
    mutationFn: (corps: { ancien: string; nouveau: string }) =>
      appeler(client.PUT("/comptes/moi/mot-de-passe", { body: corps })),
  });
}

/** POST /comptes/moi/email (ligne 9) : un lien part vers la nouvelle adresse. */
export function useChangerEmail() {
  const client = utiliserClientApi();
  return useMutation({
    mutationFn: (nouvelEmail: string) =>
      appeler(client.POST("/comptes/moi/email", { body: { nouvelEmail } })),
  });
}

/** POST /confirmations-email/{jeton} (ligne 10), sans session. */
export function useConfirmerEmail() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (jeton: string) =>
      appeler(client.POST("/confirmations-email/{jeton}", { params: { path: { jeton } } })),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["compte"] }),
  });
}

/** GET /comptes/moi/stockage (ligne 15) : la jauge, recalculée à chaque ouverture. */
export function useStockage() {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: ["reglages", "stockage"],
    queryFn: () => appeler(client.GET("/comptes/moi/stockage")),
    staleTime: 0,
  });
}

/** POST /comptes/moi/exports (ligne 17) : l'archive est préparée par le worker. */
export function useDemanderExport() {
  const client = utiliserClientApi();
  return useMutation({
    mutationFn: () => appeler(client.POST("/comptes/moi/exports")),
  });
}

/** Le temps de relire un export en préparation (le worker met quelques secondes). */
const INTERVALLE_EXPORT_MS = 2000;

/** GET /exports/{id} (ligne 18) : relu tant que l'archive se prépare. */
export function useExport(id: Ref<string | undefined>) {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: computed(() => ["reglages", "export", id.value] as const),
    queryFn: () =>
      appeler(client.GET("/exports/{id}", { params: { path: { id: id.value ?? "" } } })),
    enabled: computed(() => id.value !== undefined),
    staleTime: 0,
    retry: false,
    refetchInterval: (requete) =>
      requete.state.data?.statut === "en_preparation" ? INTERVALLE_EXPORT_MS : false,
  });
}

/** POST /comptes/moi/suppression (ligne 19) : il faut écrire SUPPRIMER. */
export function useDemanderSuppression() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (confirmation: string) =>
      appeler(
        client.POST("/comptes/moi/suppression", {
          body: { confirmation } as { confirmation: "SUPPRIMER" },
        }),
      ),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["compte"] }),
  });
}

/** DELETE /comptes/moi/suppression (ligne 20) : les liens coupés rouvrent. */
export function useAnnulerSuppression() {
  const client = utiliserClientApi();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: () => appeler(client.DELETE("/comptes/moi/suppression")),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["compte"] }),
  });
}
