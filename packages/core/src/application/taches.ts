/** Noms des tâches de la file, partagés par l'API (qui publie) et le worker (qui consomme). */
export const TACHES = {
  traiterAudio: "traiter-audio",
  genererFormeOnde: "generer-forme-onde",
} as const;

export type NomTache = (typeof TACHES)[keyof typeof TACHES];
