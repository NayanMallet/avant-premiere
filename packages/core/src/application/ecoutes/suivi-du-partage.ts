import { estComplete } from "../../domain/statistiques/calculs.js";
import { votantDe } from "../commentaires/avis.js";
import { decrireSon, sonIdsDuPartage } from "../partages/sons-du-partage.js";
import { partageDuJeton } from "../partages/vues.js";

import type {
  IdInvite,
  IdOption,
  IdPartage,
  IdSon,
  IdSondage,
  IdVersion,
} from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type {
  DepotCommentaires,
  DepotComptes,
  DepotEcoutes,
  DepotInvites,
  DepotPartages,
  DepotProjets,
  DepotSons,
  DepotStatistiques,
  DepotVersions,
  DepotVotes,
  Votant,
} from "../ports/depots.js";
import type { GenerateurJetons, StockageFichiers } from "../ports/services.js";

/** Où en est la personne sur un son du lien. */
export interface SuiviSon {
  readonly sonId: IdSon;
  /** Là où sa dernière écoute s'est arrêtée ; null si elle ne l'a pas encore lancé. */
  readonly reprise: { readonly versionId: IdVersion; readonly positionMs: number } | null;
  /** Au moins une écoute couvre 90 % du son (même seuil que les statistiques, ADR 0018). */
  readonly ecouteComplete: boolean;
  readonly commentaires: number;
}

/** Écran 16, « Invité qui revient » : ce que la personne a déjà fait par ce lien. */
export interface VueSuivi {
  readonly prenom: string | null;
  readonly anonyme: boolean | null;
  /** L'invité à rattacher à un compte (« Garde tes sons ») ; null pour un compte ou un invité déjà rattaché. */
  readonly inviteId: IdInvite | null;
  readonly sons: readonly SuiviSon[];
  readonly vote: { readonly sondageId: IdSondage; readonly optionId: IdOption } | null;
  /** Le dernier son écouté : celui que « Reprendre » relance. */
  readonly dernierSonId: IdSon | null;
}

interface Dependances {
  readonly partages: DepotPartages;
  readonly sons: DepotSons;
  readonly versions: DepotVersions;
  readonly projets: DepotProjets;
  readonly ecoutes: DepotEcoutes;
  readonly statistiques: DepotStatistiques;
  readonly commentaires: DepotCommentaires;
  readonly votes: DepotVotes;
  readonly invites: DepotInvites;
  readonly comptes: DepotComptes;
  readonly jetons: GenerateurJetons;
  readonly stockage: Pick<StockageFichiers, "urlSignee">;
}

/**
 * Le suivi d'une personne sur un lien (écran 16) : reprise, sons écoutés
 * jusqu'au bout, commentaires et vote. Rien pour une requête anonyme : sans
 * cookie d'invité ni session, il n'y a personne à reconnaître.
 */
export class LireSuiviDuPartage {
  constructor(private readonly dependances: Dependances) {}

  async executer(jeton: string, identite: Identite): Promise<VueSuivi | null> {
    const votant = votantDe(identite);
    if (votant === null) return null;
    const d = this.dependances;
    const partage = await partageDuJeton(d, jeton);
    const qui = await this.qui(votant, partage.id);
    if (qui === null) return null;
    const sonIds = await sonIdsDuPartage(d, partage);
    const [ecoutes, observees, commentaires, vote, durees] = await Promise.all([
      d.ecoutes.duVotant(partage.id, votant),
      d.statistiques.ecoutes(sonIds, { depuis: null, jusqua: null }),
      d.commentaires.compterDuVotant(sonIds, votant),
      partage.sondageId === null ? null : d.votes.trouver(partage.sondageId, votant),
      this.durees(sonIds),
    ]);
    const cle = votant.compteId ?? votant.inviteId;
    const miennes = observees.filter((observee) => observee.auditeur === cle);
    const derniere = new Map(ecoutes.map((ecoute) => [ecoute.sonId, ecoute]));
    return {
      ...qui,
      sons: sonIds.map((sonId) => {
        const ecoute = derniere.get(sonId);
        const duree = durees.get(sonId) ?? 0;
        return {
          sonId,
          reprise:
            ecoute === undefined
              ? null
              : { versionId: ecoute.versionId, positionMs: ecoute.positionMs },
          ecouteComplete:
            duree > 0 &&
            miennes.some((observee) => observee.sonId === sonId && estComplete(observee, duree)),
          commentaires: commentaires.get(sonId) ?? 0,
        };
      }),
      vote: vote === null ? null : { sondageId: vote.sondageId, optionId: vote.optionId },
      dernierSonId: ecoutes.at(-1)?.sonId ?? null,
    };
  }

  private async durees(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>> {
    const sons = await Promise.all(sonIds.map((id) => this.dependances.sons.trouverParId(id)));
    const decrits = await Promise.all(
      sons.flatMap((son) => (son === null ? [] : [decrireSon(this.dependances, son)])),
    );
    return new Map(decrits.map(({ vue }) => [vue.son.id, vue.dureeMs]));
  }

  /** Un invité n'est reconnu que sur le lien qui l'a créé : son cookie vaut pour un seul partage. */
  private async qui(
    votant: Votant,
    partageId: IdPartage,
  ): Promise<Pick<VueSuivi, "prenom" | "anonyme" | "inviteId"> | null> {
    if (votant.inviteId !== null) {
      const invite = await this.dependances.invites.trouverParId(votant.inviteId);
      if (invite?.partageId !== partageId) return null;
      return {
        prenom: invite.prenom,
        anonyme: invite.anonyme,
        inviteId: invite.compteId === null ? invite.id : null,
      };
    }
    const compte =
      votant.compteId === null
        ? null
        : await this.dependances.comptes.trouverParId(votant.compteId);
    return { prenom: compte?.prenom ?? null, anonyme: false, inviteId: null };
  }
}
