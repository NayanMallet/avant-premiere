import { MotDePasseIncorrect, NonAuthentifie } from "../../domain/erreurs.js";
import { creerMotDePasse } from "../../domain/valeurs/mot-de-passe.js";
import { exigerCompte } from "../identite.js";

import type { Identite } from "../identite.js";
import type { DepotComptes, DepotSessions } from "../ports/depots.js";
import type { HacheurMotDePasse } from "../ports/services.js";

export interface DemandeChangementMotDePasse {
  readonly ancien: string;
  readonly nouveau: string;
}

/**
 * Contrat, ligne 8 (écran 12) : changer de mot de passe en prouvant l'ancien,
 * puis fermer les autres sessions : un appareil volé perd l'accès (OWASP
 * ASVS 3.3.3). Un compte sans mot de passe (auditeur) ne peut pas prouver
 * l'ancien : même réponse qu'un mauvais mot de passe.
 */
export class ChangerMotDePasse {
  constructor(
    private readonly dependances: {
      readonly comptes: DepotComptes;
      readonly sessions: DepotSessions;
      readonly hacheur: HacheurMotDePasse;
    },
  ) {}

  async executer(identite: Identite, demande: DemandeChangementMotDePasse): Promise<void> {
    const connecte = exigerCompte(identite);
    const { comptes, sessions, hacheur } = this.dependances;
    const nouveau = creerMotDePasse(demande.nouveau, "/nouveau");
    const compte = await comptes.trouverParId(connecte.id);
    if (compte === null) throw new NonAuthentifie();
    if (compte.motDePasseHache === null) {
      await hacheur.verifierFactice(demande.ancien);
      throw new MotDePasseIncorrect();
    }
    if (!(await hacheur.verifier(demande.ancien, compte.motDePasseHache))) {
      throw new MotDePasseIncorrect();
    }
    await comptes.enregistrer({ ...compte, motDePasseHache: await hacheur.hacher(nouveau) });
    await sessions.supprimerAutres(compte.id, connecte.sessionId);
  }
}
