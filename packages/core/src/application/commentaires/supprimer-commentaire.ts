import { AccesRefuse, RessourceIntrouvable } from "../../domain/erreurs.js";
import { accesAuSon, exigerLecture } from "../avis/acces.js";

import type { Commentaire } from "../../domain/commentaires/commentaire.js";
import type { IdCommentaire } from "../../domain/valeurs/identifiants.js";
import type { AccesSon } from "../avis/acces.js";
import type { Identite } from "../identite.js";
import type {
  DepotCommentaires,
  DepotInvites,
  DepotPartages,
  DepotProjets,
  DepotSons,
} from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";

/**
 * Contrat, ligne 67 : l'auteur retire son commentaire, l'artiste modère ceux de
 * son son. Un autre proche qui le voit reçoit 403 ; qui ne le voit pas, 404.
 */
export class SupprimerCommentaire {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly partages: DepotPartages;
      readonly invites: DepotInvites;
      readonly projets: DepotProjets;
      readonly commentaires: DepotCommentaires;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(identite: Identite, id: IdCommentaire): Promise<void> {
    const { commentaires, horloge } = this.dependances;
    const commentaire = await commentaires.trouverParId(id);
    if (commentaire === null) throw new RessourceIntrouvable();
    const maintenant = horloge.maintenant();
    const acces = await accesAuSon(this.dependances, identite, commentaire.sonId, maintenant);
    if (!acces.proprietaire && !estAuteur(commentaire, identite)) {
      exigerLecture(acces, maintenant);
      if (!estVisible(commentaire, acces)) throw new RessourceIntrouvable();
      throw new AccesRefuse("Seuls son auteur et l'artiste peuvent retirer ce commentaire.");
    }
    await commentaires.supprimer(id);
  }
}

function estAuteur(commentaire: Commentaire, identite: Identite): boolean {
  return (
    (commentaire.compteId !== null && commentaire.compteId === identite.compte?.id) ||
    (commentaire.inviteId !== null && commentaire.inviteId === identite.invite?.id)
  );
}

/** Ce qu'un proche peut lire : son partage et les mots de l'artiste. */
function estVisible(commentaire: Commentaire, acces: AccesSon): boolean {
  return (
    commentaire.partageId === (acces.partage?.id ?? null) ||
    commentaire.compteId === acces.son.artisteId
  );
}
