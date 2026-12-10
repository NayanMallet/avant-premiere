import {
  EmailDejaUtilise,
  LienExpire,
  NonAuthentifie,
  RessourceIntrouvable,
} from "../../domain/erreurs.js";
import {
  etatLienConnexion,
  expirationLienConnexion,
  OCTETS_JETON_LIEN,
} from "../../domain/sessions/lien-connexion.js";
import { creerEmail } from "../../domain/valeurs/email.js";
import { exigerCompte } from "../identite.js";

import type { Identite } from "../identite.js";
import type { DepotComptes, DepotConfirmationsEmail } from "../ports/depots.js";
import type { AdressesWeb, GenerateurJetons, Horloge, Messagerie } from "../ports/services.js";

/**
 * Contrat, ligne 9 (écran 12) : demander une nouvelle adresse. Un lien part
 * vers elle ; l'ancienne reste active jusqu'à la confirmation (ligne 10).
 */
export class ChangerEmail {
  constructor(
    private readonly dependances: {
      readonly comptes: DepotComptes;
      readonly confirmationsEmail: DepotConfirmationsEmail;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
      readonly messagerie: Messagerie;
      readonly adresses: AdressesWeb;
    },
  ) {}

  async executer(identite: Identite, demande: { readonly nouvelEmail: string }): Promise<void> {
    const connecte = exigerCompte(identite);
    const { comptes, confirmationsEmail, horloge, jetons, messagerie, adresses } = this.dependances;
    const nouvelEmail = creerEmail(demande.nouvelEmail, "/nouvelEmail");
    const compte = await comptes.trouverParId(connecte.id);
    if (compte === null) throw new NonAuthentifie();
    // L'adresse appartient déjà à quelqu'un (ou à soi) : 409, comme à l'inscription.
    if ((await comptes.trouverParEmail(nouvelEmail)) !== null) throw new EmailDejaUtilise();

    const maintenant = horloge.maintenant();
    const jeton = jetons.generer(OCTETS_JETON_LIEN);
    const expireLe = expirationLienConnexion(maintenant);
    await confirmationsEmail.ajouter({
      empreinteJeton: jetons.empreinte(jeton),
      compteId: compte.id,
      nouvelEmail,
      creeLe: maintenant,
      expireLe,
      utiliseLe: null,
    });
    await messagerie.envoyerConfirmationEmail({
      destinataire: nouvelEmail,
      prenom: compte.prenom,
      url: adresses.confirmationEmail(jeton),
      expireLe,
    });
  }
}

/**
 * Contrat, ligne 10 : ouvrir le lien reçu à la nouvelle adresse, sans être
 * connecté (on peut l'ouvrir sur un autre appareil). Sert une fois, 15
 * minutes (R18). Si l'adresse a été prise entre-temps, le lien ne vaut plus.
 */
export class ConfirmerEmail {
  constructor(
    private readonly dependances: {
      readonly comptes: DepotComptes;
      readonly confirmationsEmail: DepotConfirmationsEmail;
      readonly horloge: Horloge;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(jeton: string): Promise<void> {
    const { comptes, confirmationsEmail, horloge, jetons } = this.dependances;
    const empreinte = jetons.empreinte(jeton);
    const confirmation = await confirmationsEmail.trouverParEmpreinte(empreinte);
    if (confirmation === null) throw new RessourceIntrouvable();
    const maintenant = horloge.maintenant();
    if (etatLienConnexion(confirmation, maintenant) !== "utilisable") throw new LienExpire();
    if (!(await confirmationsEmail.marquerUtilisee(empreinte, maintenant))) throw new LienExpire();

    const compte = await comptes.trouverParId(confirmation.compteId);
    if (compte === null) throw new RessourceIntrouvable();
    try {
      await comptes.enregistrer({ ...compte, email: confirmation.nouvelEmail });
    } catch (erreur) {
      if (erreur instanceof EmailDejaUtilise) throw new LienExpire();
      throw erreur;
    }
  }
}
