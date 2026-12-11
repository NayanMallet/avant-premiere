/** Noms des tâches de la file, partagés par l'API (qui publie) et le worker (qui consomme). */
export const TACHES = {
  traiterAudio: "traiter-audio",
  genererFormeOnde: "generer-forme-onde",
} as const;

export type NomTache = (typeof TACHES)[keyof typeof TACHES];

/** Préparation d'un export (ligne 17) : une file à part, ses données nomment l'export. */
export const TACHE_EXPORT = "preparer-export";

/**
 * Tâches planifiées, sans données : le worker les lance à heure fixe (cron,
 * en UTC). L'effacement des comptes échus tourne chaque nuit (R17),
 * comme celui des archives d'export expirées.
 */
export const TACHES_PLANIFIEES = {
  effacerComptesEchus: { nom: "effacer-comptes-echus", cron: "17 3 * * *" },
  /** Les archives d'export ne survivent pas à leurs 7 jours (minimisation, RGPD). */
  effacerExportsExpires: { nom: "effacer-exports-expires", cron: "37 3 * * *" },
} as const;

export type NomTachePlanifiee = (typeof TACHES_PLANIFIEES)[keyof typeof TACHES_PLANIFIEES]["nom"];
