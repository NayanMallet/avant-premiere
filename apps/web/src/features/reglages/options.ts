/** Durées proposées pour les nouveaux liens (écran 12) ; null : jamais. */
export const EXPIRATIONS_PAR_DEFAUT = [
  { jours: 7, libelle: "Après 7 jours" },
  { jours: 30, libelle: "Après 30 jours" },
  { jours: 90, libelle: "Après 90 jours" },
  { jours: null, libelle: "Jamais" },
] as const;

/** Écoutes d'un nouveau lien (Q2, écart M3a : par lien, pas par personne) ; null : illimitées. */
export const ECOUTES_PAR_DEFAUT = [
  { ecoutes: null, libelle: "Illimitées" },
  { ecoutes: 10, libelle: "10 écoutes" },
  { ecoutes: 50, libelle: "50 écoutes" },
  { ecoutes: 100, libelle: "100 écoutes" },
] as const;

/** Une valeur de liste déroulante : un nombre, ou « aucun » pour null. */
export function versOption(valeur: number | null): string {
  return valeur === null ? "aucun" : String(valeur);
}

export function depuisOption(option: string): number | null {
  return option === "aucun" ? null : Number(option);
}

export const EVENEMENTS = [
  {
    cle: "nouveauCommentaire",
    libelle: "Nouveau commentaire",
    detail: "Un proche commente un instant d’un son.",
  },
  {
    cle: "nouveauVote",
    libelle: "Nouveau vote",
    detail: "Quelqu’un vote dans un de tes sondages.",
  },
  {
    cle: "demandeDeLien",
    libelle: "Demande de nouveau lien",
    detail: "Un proche demande un lien qui marche encore.",
  },
  {
    cle: "premiereEcoute",
    libelle: "Première écoute d’un proche",
    detail: "Quelqu’un ouvre ton lien pour la première fois.",
  },
  {
    cle: "lienBientotExpire",
    libelle: "Lien bientôt expiré",
    detail: "Trois jours avant la fin d’un lien.",
  },
  {
    cle: "resumeHebdomadaire",
    libelle: "Résumé de la semaine",
    detail: "Écoutes, moments forts et votes, chaque lundi.",
  },
] as const;
