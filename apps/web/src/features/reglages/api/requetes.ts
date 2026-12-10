import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";

import { utiliserClientApi } from "@/shared/api/client";
import { CLE_PREFERENCES } from "@/shared/api/preferences";
import { appeler } from "@/shared/api/probleme";

import type { Preferences, PreferencesNotifications } from "../types";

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
