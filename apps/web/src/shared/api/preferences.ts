import { useQuery } from "@tanstack/vue-query";

import { utiliserClientApi } from "./client";
import { appeler } from "./probleme";

import type { components } from "@avant-premiere/contract";
import type { UseQueryReturnType } from "@tanstack/vue-query";

type Preferences = components["schemas"]["Preferences"];

/**
 * Les préférences de l'artiste (écran 12) servent de valeurs par défaut à
 * plusieurs fonctionnalités (import, partage) : leur lecture vit ici, leur
 * modification dans la fonctionnalité « réglages ».
 */
export const CLE_PREFERENCES = ["reglages", "preferences"] as const;

/** GET /comptes/moi/preferences (ligne 11). */
export function usePreferences(): UseQueryReturnType<Preferences, Error> {
  const client = utiliserClientApi();
  return useQuery({
    queryKey: CLE_PREFERENCES,
    queryFn: () => appeler(client.GET("/comptes/moi/preferences")),
  });
}
