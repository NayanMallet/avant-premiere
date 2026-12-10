import { adressesCandidates } from "../../domain/artistes/artiste.js";
import { LANGUE_PAR_DEFAUT, verifierMotDePassePourRole } from "../../domain/comptes/compte.js";
import { creerEmail } from "../../domain/valeurs/email.js";
import { creerMotDePasse } from "../../domain/valeurs/mot-de-passe.js";
import { creerPrenom } from "../../domain/valeurs/prenom.js";
import { envoyerLienConnexion } from "../sessions/envoyer-lien-connexion.js";

import type { Compte, Role } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";
import type { Depots, UniteDeTravail } from "../ports/depots.js";
import type { GenerateurIds, HacheurMotDePasse } from "../ports/services.js";
import type { DependancesLienConnexion } from "../sessions/envoyer-lien-connexion.js";

export interface DemandeCreationCompte {
  readonly email: string;
  readonly prenom: string;
  readonly role: Role;
  readonly motDePasse?: string;
  /** Identifiant de l'invité à rattacher, pris en compte seulement s'il est celui du cookie. */
  readonly jetonInvite?: string;
}

export interface CompteCree {
  readonly compte: Compte;
  /** Vrai pour un auditeur : il reçoit un lien de connexion (réponse 202). */
  readonly lienEnvoye: boolean;
}

/** Contrat, ligne 1 : s'inscrire, et garder ses sons d'invité (« Garde tes sons »). */
export class CreerCompte {
  constructor(
    private readonly dependances: DependancesLienConnexion & {
      readonly uniteDeTravail: UniteDeTravail;
      readonly ids: GenerateurIds;
      readonly hacheur: HacheurMotDePasse;
    },
  ) {}

  async executer(demande: DemandeCreationCompte, identite: Identite): Promise<CompteCree> {
    const compte = await this.preparer(demande);
    const inviteARattacher =
      demande.jetonInvite !== undefined && identite.invite?.id === demande.jetonInvite
        ? identite.invite.id
        : null;

    await this.dependances.uniteDeTravail.executer(async (depots: Depots) => {
      await depots.comptes.ajouter(compte);
      if (compte.role === "artiste") {
        // Le nom d'artiste saisi à l'inscription (écran 15) devient le nom de scène (Q6).
        await depots.artistes.ajouterAvecAdresseLibre(
          { compteId: compte.id, nomScene: compte.prenom, creeLe: compte.creeLe },
          adressesCandidates(compte.id, compte.prenom),
        );
      }
      if (inviteARattacher === null) return;
      const invite = await depots.invites.trouverParId(inviteARattacher);
      if (invite !== null && invite.compteId === null) {
        await depots.invites.enregistrer({ ...invite, compteId: compte.id });
      }
    });

    if (compte.role === "auditeur") {
      await envoyerLienConnexion(this.dependances, compte);
      return { compte, lienEnvoye: true };
    }
    return { compte, lienEnvoye: false };
  }

  private async preparer(demande: DemandeCreationCompte): Promise<Compte> {
    const { ids, hacheur, horloge } = this.dependances;
    verifierMotDePassePourRole(demande.role, demande.motDePasse !== undefined);
    const email = creerEmail(demande.email);
    const prenom = creerPrenom(demande.prenom);
    const motDePasseHache =
      demande.motDePasse === undefined
        ? null
        : await hacheur.hacher(creerMotDePasse(demande.motDePasse));
    return {
      id: ids.generer("compte"),
      email,
      prenom,
      role: demande.role,
      langue: LANGUE_PAR_DEFAUT,
      motDePasseHache,
      creeLe: horloge.maintenant(),
      suppressionPrevueLe: null,
    };
  }
}
