import { AnonymatNonAutorise, NonAuthentifie } from "../../domain/erreurs.js";
import { choisirIdentite } from "../../domain/invites/invite.js";
import { creerPrenom } from "../../domain/valeurs/prenom.js";
import { exigerInvite } from "../identite.js";

import type { Invite } from "../../domain/invites/invite.js";
import type { Identite } from "../identite.js";
import type { DepotInvites, DepotPartages } from "../ports/depots.js";

export interface DemandeModificationInvite {
  readonly prenom?: string;
  readonly anonyme?: boolean;
}

/** Contrat, ligne 22 : choisir mon prénom ou l'anonymat (R15). */
export class ModifierMonInvite {
  constructor(
    private readonly dependances: {
      readonly invites: DepotInvites;
      readonly partages: DepotPartages;
    },
  ) {}

  async executer(identite: Identite, demande: DemandeModificationInvite): Promise<Invite> {
    const { invites, partages } = this.dependances;
    const invite = await invites.trouverParId(exigerInvite(identite).id);
    if (invite === null) throw new NonAuthentifie();
    if (demande.anonyme === true) {
      // R15 : l'anonymat suit le réglage du partage par lequel l'invité est arrivé.
      const partage = await partages.trouverParId(invite.partageId);
      if (partage?.anonymatAutorise !== true) throw new AnonymatNonAutorise();
    }
    const modifie = choisirIdentite(invite, {
      ...(demande.prenom === undefined ? {} : { prenom: creerPrenom(demande.prenom) }),
      ...(demande.anonyme === undefined ? {} : { anonyme: demande.anonyme }),
    });
    await invites.enregistrer(modifie);
    return modifie;
  }
}
