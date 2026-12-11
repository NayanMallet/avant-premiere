import { ValeursInvalides } from "../erreurs.js";
import { ECOUTES_MAX_PAR_PARTAGE, REGLAGES_PARTAGE_PAR_DEFAUT } from "../partages/partage.js";
import { REGLAGES_PAR_DEFAUT } from "../sons/son.js";

import type { ErreurDeChamp } from "../erreurs.js";
import type { Genre, Visibilite } from "../sons/son.js";

/** Lignes 11 et 12 : ce que l'écran 8 propose pour un nouveau son. */
export interface PreferencesNouveauxSons {
  readonly visibilite: Visibilite;
  readonly commentairesAutorises: boolean;
  readonly votesAutorises: boolean;
  /** Coupé par défaut. */
  readonly telechargementAutorise: boolean;
  /** Garder le fichier original en qualité studio. */
  readonly qualiteStudio: boolean;
  readonly genre: Genre | null;
}

/** Ce que l'écran 4 propose pour un nouveau lien. */
export interface PreferencesPartages {
  /** null : le lien n'expire jamais. */
  readonly expirationJours: number | null;
  /** null : écoutes illimitées. */
  readonly ecoutesMax: number | null;
  readonly anonymatAutorise: boolean;
  /** Avis à l'aveugle, activé par défaut. */
  readonly aveugle: boolean;
}

export interface Preferences {
  readonly nouveauxSons: PreferencesNouveauxSons;
  readonly partages: PreferencesPartages;
}

export const EVENEMENTS_NOTIFIES = [
  "nouveauCommentaire",
  "nouveauVote",
  "demandeDeLien",
  "premiereEcoute",
  "lienBientotExpire",
  "resumeHebdomadaire",
] as const;
export type EvenementNotifie = (typeof EVENEMENTS_NOTIFIES)[number];

export interface Canaux {
  readonly email: boolean;
  readonly telephone: boolean;
}

/** Lignes 13 et 14 : quels événements préviennent l'artiste, et quand se taire. */
export interface PreferencesNotifications {
  readonly evenements: Readonly<Record<EvenementNotifie, Canaux>>;
  /** Heures locales « HH:MM » ; null : pas d'heures calmes. */
  readonly heuresCalmes: { readonly debut: string; readonly fin: string } | null;
}

/** Les valeurs d'un compte qui n'a rien réglé : celles des écrans 4, 8 et 12. */
export const PREFERENCES_PAR_DEFAUT: Preferences = {
  nouveauxSons: {
    visibilite: "privee",
    ...REGLAGES_PAR_DEFAUT,
    qualiteStudio: true,
    genre: null,
  },
  partages: {
    expirationJours: REGLAGES_PARTAGE_PAR_DEFAUT.expirationJours,
    ecoutesMax: REGLAGES_PARTAGE_PAR_DEFAUT.ecoutesMax,
    anonymatAutorise: REGLAGES_PARTAGE_PAR_DEFAUT.anonymatAutorise,
    aveugle: REGLAGES_PARTAGE_PAR_DEFAUT.aveugle,
  },
};

const EMAIL_SEUL: Canaux = { email: true, telephone: false };
const AUCUN: Canaux = { email: false, telephone: false };

export const PREFERENCES_NOTIFICATIONS_PAR_DEFAUT: PreferencesNotifications = {
  evenements: {
    nouveauCommentaire: EMAIL_SEUL,
    nouveauVote: AUCUN,
    demandeDeLien: EMAIL_SEUL,
    premiereEcoute: AUCUN,
    lienBientotExpire: EMAIL_SEUL,
    resumeHebdomadaire: EMAIL_SEUL,
  },
  heuresCalmes: { debut: "22:00", fin: "08:00" },
};

const EXPIRATION_JOURS_MAX = 365;

function entierDans(valeur: number | null, min: number, max: number): boolean {
  return valeur === null || (Number.isInteger(valeur) && valeur >= min && valeur <= max);
}

/** Bornes du contrat, revérifiées ici pour que le cœur ne dépende pas du seul schéma. */
export function verifierPreferences(preferences: Preferences): void {
  const { expirationJours, ecoutesMax } = preferences.partages;
  const erreurs: ErreurDeChamp[] = [];
  if (!entierDans(expirationJours, 1, EXPIRATION_JOURS_MAX)) {
    erreurs.push({
      pointeur: "/partages/expirationJours",
      detail: `Entre 1 et ${String(EXPIRATION_JOURS_MAX)} jours.`,
    });
  }
  if (!entierDans(ecoutesMax, 1, ECOUTES_MAX_PAR_PARTAGE)) {
    erreurs.push({
      pointeur: "/partages/ecoutesMax",
      detail: `Entre 1 et ${String(ECOUTES_MAX_PAR_PARTAGE)} écoutes.`,
    });
  }
  if (erreurs.length > 0) throw new ValeursInvalides(erreurs);
}

const HEURE = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

export function verifierPreferencesNotifications(preferences: PreferencesNotifications): void {
  const calmes = preferences.heuresCalmes;
  if (calmes === null) return;
  const erreurs: ErreurDeChamp[] = [];
  if (!HEURE.test(calmes.debut)) {
    erreurs.push({ pointeur: "/heuresCalmes/debut", detail: "Heure au format HH:MM." });
  }
  if (!HEURE.test(calmes.fin)) {
    erreurs.push({ pointeur: "/heuresCalmes/fin", detail: "Heure au format HH:MM." });
  }
  if (erreurs.length === 0 && calmes.debut === calmes.fin) {
    erreurs.push({ pointeur: "/heuresCalmes/fin", detail: "La fin doit différer du début." });
  }
  if (erreurs.length > 0) throw new ValeursInvalides(erreurs);
}
