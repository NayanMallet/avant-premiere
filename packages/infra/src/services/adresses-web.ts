import type { AdressesWeb } from "@avant-premiere/core";

/** Adresses de l'application web citées dans les e-mails et les liens de partage. */
export function adressesWeb(urlBase: string): AdressesWeb {
  const base = urlBase.replace(/\/+$/u, "");
  return {
    lienConnexion: (jeton) => `${base}/connexion/lien/${encodeURIComponent(jeton)}`,
    confirmationEmail: (jeton) => `${base}/confirmer-email/${encodeURIComponent(jeton)}`,
    lienPartage: (jeton) => `${base}/p/${encodeURIComponent(jeton)}`,
    exportDonnees: (id) => `${base}/reglages?export=${encodeURIComponent(id)}`,
  };
}
