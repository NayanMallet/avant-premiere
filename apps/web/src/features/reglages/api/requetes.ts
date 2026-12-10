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
