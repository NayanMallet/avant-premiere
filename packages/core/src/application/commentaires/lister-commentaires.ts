import { FiltreInvalide } from "../../domain/erreurs.js";
import { accesAuSon, exigerLecture } from "../avis/acces.js";

import { avisMasques } from "./avis.js";

import type { Commentaire } from "../../domain/commentaires/commentaire.js";
import type { IdCommentaire, IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { AccesSon } from "../avis/acces.js";
import type { Identite } from "../identite.js";
import type {
  DepotCommentaires,
  DepotInvites,
  DepotPartages,
  DepotProjets,
  DepotSons,
  DepotVotes,
  FiltresCommentaires,
  PorteeCommentaires,
} from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";

export interface DemandeListeCommentaires {
  readonly versionId?: IdVersion;
  readonly depuisMs?: number;
  readonly jusquAMs?: number;
  /** Curseur opaque rendu par la page précédente. */
  readonly apres?: string;
  readonly limit: number;
}

export interface ListeCommentaires {
  readonly elements: readonly Commentaire[];
  /** R4 : vrai quand des avis existent peut-être, masqués jusqu'au sien. */
  readonly visiblesApresTonAvis: boolean;
  /** Curseur de la page suivante ; null à la dernière. */
  readonly suivant: string | null;
}

/**
 * Contrat, ligne 66 : les commentaires d'un son, triés par position. Le filtre
 * de l'avis à l'aveugle est fait ici, jamais par l'interface : rien ne fuit
 * dans la réponse (R4).
 */
export class ListerCommentaires {
  constructor(
    private readonly dependances: {
      readonly sons: DepotSons;
      readonly partages: DepotPartages;
      readonly invites: DepotInvites;
      readonly projets: DepotProjets;
      readonly commentaires: DepotCommentaires;
      readonly votes: DepotVotes;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(
    identite: Identite,
    sonId: IdSon,
    demande: DemandeListeCommentaires,
  ): Promise<ListeCommentaires> {
    const maintenant = this.dependances.horloge.maintenant();
    const acces = await accesAuSon(this.dependances, identite, sonId, maintenant);
    exigerLecture(acces, maintenant);
    const filtres = filtresDe(demande);
    if (await avisMasques(this.dependances, acces, sonId, identite)) {
      return { elements: [], visiblesApresTonAvis: true, suivant: null };
    }
    const trouves = await this.dependances.commentaires.lister(
      sonId,
      porteeDe(acces),
      filtres,
      demande.limit + 1,
    );
    const elements = trouves.slice(0, demande.limit);
    const dernier = elements.at(-1);
    const suivant =
      trouves.length > demande.limit && dernier !== undefined ? encoderCurseur(dernier) : null;
    return { elements, visiblesApresTonAvis: false, suivant };
  }
}

function porteeDe(acces: AccesSon): PorteeCommentaires {
  if (acces.proprietaire) return { type: "tout" };
  if (acces.partage === null) return { type: "public" };
  return { type: "partage", partageId: acces.partage.id, artisteId: acces.son.artisteId };
}

function filtresDe(demande: DemandeListeCommentaires): FiltresCommentaires {
  const { versionId, depuisMs, jusquAMs, apres } = demande;
  if (depuisMs !== undefined && jusquAMs !== undefined && depuisMs > jusquAMs) {
    throw new FiltreInvalide("« depuis_ms » doit précéder « jusqu_a_ms ».");
  }
  return {
    ...(versionId === undefined ? {} : { versionId }),
    ...(depuisMs === undefined ? {} : { depuisMs }),
    ...(jusquAMs === undefined ? {} : { jusquAMs }),
    ...(apres === undefined ? {} : { apres: decoderCurseur(apres) }),
  };
}

/** Le curseur : position et identifiant du dernier commentaire (« 74000-c_… »), sûr dans une URL. */
export function encoderCurseur(commentaire: Commentaire): string {
  return `${String(commentaire.positionMs)}-${commentaire.id}`;
}

function decoderCurseur(curseur: string): {
  readonly positionMs: number;
  readonly id: IdCommentaire;
} {
  const [position = "", id] = curseur.split("-", 2);
  const positionMs = /^\d{1,9}$/u.test(position) ? Number(position) : Number.NaN;
  if (Number.isNaN(positionMs) || id === undefined || !/^c_[0-9a-z]{26}$/u.test(id)) {
    throw new FiltreInvalide("Ce curseur de page n'est pas valide.");
  }
  return { positionMs, id: id as IdCommentaire };
}
