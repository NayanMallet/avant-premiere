import type { AdressesWeb } from "@avant-premiere/core";

/** Adresses de l'application web citées dans les e-mails. */
export function adressesWeb(urlBase: string): AdressesWeb {
  const base = urlBase.replace(/\/+$/u, "");
  return {
    lienConnexion: (jeton) => `${base}/connexion/lien/${encodeURIComponent(jeton)}`,
  };
}
