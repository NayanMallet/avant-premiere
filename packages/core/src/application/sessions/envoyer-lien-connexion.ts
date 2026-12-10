import {
  expirationLienConnexion,
  OCTETS_JETON_LIEN,
} from "../../domain/sessions/lien-connexion.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { DepotLiensConnexion } from "../ports/depots.js";
import type { AdressesWeb, GenerateurJetons, Horloge, Messagerie } from "../ports/services.js";

export interface DependancesLienConnexion {
  readonly liensConnexion: DepotLiensConnexion;
  readonly horloge: Horloge;
  readonly jetons: GenerateurJetons;
  readonly messagerie: Messagerie;
  readonly adresses: AdressesWeb;
}

/** Crée un lien de connexion à usage unique (R18) et l'envoie par e-mail. */
export async function envoyerLienConnexion(
  dependances: DependancesLienConnexion,
  compte: Compte,
): Promise<void> {
  const { liensConnexion, horloge, jetons, messagerie, adresses } = dependances;
  const maintenant = horloge.maintenant();
  const jeton = jetons.generer(OCTETS_JETON_LIEN);
  const expireLe = expirationLienConnexion(maintenant);
  await liensConnexion.ajouter({
    empreinteJeton: jetons.empreinte(jeton),
    compteId: compte.id,
    creeLe: maintenant,
    expireLe,
    utiliseLe: null,
  });
  await messagerie.envoyerLienConnexion({
    destinataire: compte.email,
    prenom: compte.prenom,
    url: adresses.lienConnexion(jeton),
    expireLe,
  });
}
