import { normaliserTexte } from "../../domain/commentaires/commentaire.js";
import { verifierPosition } from "../../domain/ecoutes/ecoute.js";
import { CommentairesDesactives, ValeursInvalides } from "../../domain/erreurs.js";
import { accesAuSon, exigerAction } from "../avis/acces.js";
import { estJouable, exigerAuditeur } from "../ecoutes/acces.js";

import type { AuteurCommentaire, Commentaire } from "../../domain/commentaires/commentaire.js";
import type { Invite } from "../../domain/invites/invite.js";
import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { AccesSon } from "../avis/acces.js";
import type { Auditeur } from "../ecoutes/acces.js";
import type { Identite } from "../identite.js";
import type {
  DepotCommentaires,
  DepotComptes,
  DepotInvites,
  DepotPartages,
  DepotProjets,
  DepotSons,
  DepotVersions,
} from "../ports/depots.js";
import type { GenerateurIds, Horloge } from "../ports/services.js";

export interface DemandeCommentaire {
  readonly positionMs: number;
  readonly versionId: IdVersion;
  readonly texte: string;
}

/**
 * Contrat, ligne 65 : « Commenter à 1:12 ». Le partage doit l'autoriser (R15),
 * le lien donner encore accès (R10) et l'instant tomber dans le son (R14).
 */
export class CommenterSon {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly partages: DepotPartages;
      readonly invites: DepotInvites;
      readonly projets: DepotProjets;
      readonly comptes: DepotComptes;
      readonly commentaires: DepotCommentaires;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
    },
  ) {}

  async executer(
    identite: Identite,
    sonId: IdSon,
    demande: DemandeCommentaire,
  ): Promise<Commentaire> {
    const { versions, commentaires, horloge, ids } = this.dependances;
    const maintenant = horloge.maintenant();
    const acces = await accesAuSon(this.dependances, identite, sonId, maintenant);
    const auditeur = exigerAuditeur(identite);
    exigerAction(acces, maintenant);
    exigerCommentairesOuverts(acces);
    const version = await versions.trouverParId(demande.versionId);
    if (!estJouable(version, sonId)) {
      throw ValeursInvalides.surChamp("/versionId", "Cette version n'existe pas pour ce son.");
    }
    verifierPosition(demande.positionMs, version.dureeMs);
    const commentaire: Commentaire = {
      id: ids.generer("commentaire"),
      sonId,
      versionId: version.id,
      partageId: acces.partage?.id ?? null,
      ...auditeur,
      auteur: await this.auteur(auditeur, acces),
      positionMs: demande.positionMs,
      texte: normaliserTexte(demande.texte),
      creeLe: maintenant,
    };
    await commentaires.ajouter(commentaire);
    return commentaire;
  }

  /** Le nom affiché, figé à l'écriture : prénom du compte, ou choix de l'invité (R15). */
  private async auteur(auditeur: Auditeur, acces: AccesSon): Promise<AuteurCommentaire> {
    const { comptes, invites } = this.dependances;
    if (auditeur.inviteId === null) {
      const compte =
        auditeur.compteId === null ? null : await comptes.trouverParId(auditeur.compteId);
      return { prenom: compte?.prenom ?? null, anonyme: false };
    }
    const invite = await invites.trouverParId(auditeur.inviteId);
    return auteurInvite(invite, acces.partage?.anonymatAutorise !== false);
  }
}

/** L'anonymat n'est retenu que si le partage le permet ; le prénom n'est alors pas gardé. */
function auteurInvite(invite: Invite | null, anonymatPermis: boolean): AuteurCommentaire {
  const anonyme = invite?.anonyme === true && anonymatPermis;
  return { prenom: anonyme ? null : (invite?.prenom ?? null), anonyme };
}

/** R15 : l'artiste commente toujours ; un proche, si le son et son partage l'acceptent. */
function exigerCommentairesOuverts(acces: AccesSon): void {
  if (acces.proprietaire) return;
  if (!acces.son.commentairesAutorises || acces.partage?.commentairesAutorises === false) {
    throw new CommentairesDesactives();
  }
}
