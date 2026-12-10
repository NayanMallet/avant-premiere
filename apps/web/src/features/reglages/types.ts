import type { components } from "@avant-premiere/contract";

export type Preferences = components["schemas"]["Preferences"];
export type PreferencesNotifications = components["schemas"]["PreferencesNotifications"];
export type EvenementNotifie = keyof PreferencesNotifications["evenements"];
