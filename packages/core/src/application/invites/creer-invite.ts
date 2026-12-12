import { PartageInconnu, TropDeRequetes, ValeursInvalides } from "../../domain/erreurs.js";
import {
  choisirIdentite,
  FENETRE_INVITES_MS,
  INVITES_MAX_PAR_HEURE,
  OCTETS_JETON_INVITE,
} from "../../domain/invites/invite.js";
import { exigerPartageAccessible } from "../../domain/partages/partage.js";
import { creerPrenom } from "../../domain/valeurs/prenom.js";

import type { ChoixIdentiteInvite, Invite } from "../../domain/invites/invite.js";
import type { AccesPartage } from "../../domain/partages/partage.js";
import type { Identite } from "../identite.js";
import type { DepotInvites, DepotPartages } from "../ports/depots.js";
import type { GenerateurIds, GenerateurJetons, Horloge } from "../ports/services.js";

export interface DemandeCreationInvite {
  readonly jetonPartage: string;
  readonly prenom?: string;
  readonly anonyme?: boolean;
}

export interface InviteObtenu {
  readonly invite: Invite;
  /** Jeton d'appareil à poser en cookie ; null si l'appareil était déjà reconnu. */
  readonly jeton: string | null;
}

/**
 * Contrat, ligne 21 : devenir invité d'un partage (R10). Un appareil déjà
 * reconnu garde son identité : c'est elle qui empêche de voter deux fois en
 * repassant par le lien.
 */
export class CreerInvite {
  constructor(
    private readonly dependances: {
      readonly invites: DepotInvites;
      readonly partages: DepotPartages;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
      readonly jetons: GenerateurJetons;
    },
  ) {}

  async executer(demande: DemandeCreationInvite, identite: Identite): Promise<InviteObtenu> {
    const partage = await this.partageAccessible(demande.jetonPartage);
    if (demande.anonyme === true && !partage.anonymatAutorise) {
      throw ValeursInvalides.surChamp(
        "/anonyme",
        "Ce partage demande d'apparaître sous ton prénom.",
      );
    }
    const choix: ChoixIdentiteInvite = {
      ...(demande.prenom === undefined ? {} : { prenom: creerPrenom(demande.prenom) }),
      ...(demande.anonyme === undefined ? {} : { anonyme: demande.anonyme }),
    };

    const existant =
      identite.invite === null
        ? null
        : await this.dependances.invites.trouverParId(identite.invite.id);
    if (existant !== null) {
      const invite = choisirIdentite(existant, choix);
      await this.dependances.invites.enregistrer(invite);
      return { invite, jeton: null };
    }
    return this.nouvelInvite(partage, choix);
  }

  private async partageAccessible(jetonPartage: string): Promise<AccesPartage> {
    const { partages, jetons, horloge } = this.dependances;
    const partage = await partages.trouverParEmpreinte(jetons.empreinte(jetonPartage));
    if (partage === null) throw new PartageInconnu();
    // Un lien épuisé reste ouvert à l'identification : c'est l'écoute qui sera refusée (ligne 61).
    exigerPartageAccessible(partage, horloge.maintenant(), { epuiseAccepte: true });
    return partage;
  }

  private async nouvelInvite(
    partage: AccesPartage,
    choix: ChoixIdentiteInvite,
  ): Promise<InviteObtenu> {
    const { invites, horloge, ids, jetons } = this.dependances;
    const maintenant = horloge.maintenant();
    const depuis = new Date(maintenant.getTime() - FENETRE_INVITES_MS);
    if ((await invites.compterDepuis(partage.id, depuis)) >= INVITES_MAX_PAR_HEURE) {
      throw new TropDeRequetes(
        "Trop de nouvelles personnes sur ce lien en peu de temps. Réessaie dans un moment.",
        15 * 60,
      );
    }
    const jeton = jetons.generer(OCTETS_JETON_INVITE);
    const invite: Invite = {
      id: ids.generer("invite"),
      empreinteJeton: jetons.empreinte(jeton),
      partageId: partage.id,
      prenom: choix.prenom ?? null,
      anonyme: choix.anonyme ?? null,
      compteId: null,
      creeLe: maintenant,
    };
    await invites.ajouter(invite);
    return { invite, jeton };
  }
}
