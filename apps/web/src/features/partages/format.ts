import type { StatutPartage } from "./types";

/** Expirations proposées à l'écran 4 ; « 7 jours » par défaut. */
export const EXPIRATIONS = [
  { valeur: "24h", libelle: "24 h", heures: 24 },
  { valeur: "7j", libelle: "7 jours", heures: 7 * 24 },
  { valeur: "30j", libelle: "30 jours", heures: 30 * 24 },
  { valeur: "90j", libelle: "90 jours", heures: 90 * 24 },
  { valeur: "jamais", libelle: "Jamais", heures: null },
] as const;

export type Expiration = (typeof EXPIRATIONS)[number]["valeur"];

const MS_PAR_HEURE = 3_600_000;

/** Le choix de l'écran 4 qui correspond à la durée des préférences (écran 12), sinon 7 jours. */
export function expirationDepuisJours(jours: number | null): Expiration {
  if (jours === null) return "jamais";
  return EXPIRATIONS.find((choix) => choix.heures === jours * 24)?.valeur ?? "7j";
}

/** La date d'expiration envoyée à l'API, ou null pour un lien qui n'expire pas. */
export function dateExpiration(expiration: Expiration, maintenant = new Date()): string | null {
  const choix = EXPIRATIONS.find((candidat) => candidat.valeur === expiration);
  if (choix === undefined || choix.heures === null) return null;
  return new Date(maintenant.getTime() + choix.heures * MS_PAR_HEURE).toISOString();
}

export const LIBELLES_STATUT: Readonly<Record<StatutPartage, string>> = {
  actif: "Actif",
  expire: "Expiré",
  revoque: "Désactivé",
  epuise: "Écoutes épuisées",
};

/** Le lien complet d'un partage listé : la liste ne renvoie que le jeton. */
export function urlPartage(jeton: string, origine = globalThis.location.origin): string {
  return `${origine}/p/${jeton}`;
}
