/** Noms des tâches de la file, partagés par l'API (qui publie) et le worker (qui consomme). */
export const TACHES = {
  traiterAudio: "traiter-audio",
  genererFormeOnde: "generer-forme-onde",
} as const;

export type NomTache = (typeof TACHES)[keyof typeof TACHES];

/**
 * Tâches planifiées, sans données : le worker les lance à heure fixe (cron,
 * en UTC). L'effacement des comptes échus tourne chaque nuit (R17).
 */
export const TACHES_PLANIFIEES = {
  effacerComptesEchus: { nom: "effacer-comptes-echus", cron: "17 3 * * *" },
} as const;

export type NomTachePlanifiee = (typeof TACHES_PLANIFIEES)[keyof typeof TACHES_PLANIFIEES]["nom"];
