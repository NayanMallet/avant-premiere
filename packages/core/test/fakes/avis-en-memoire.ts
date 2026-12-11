import { DejaVote, statutSondage } from "../../src/index.js";

import type {
  Commentaire,
  DepotCommentaires,
  DepotSondages,
  DepotVotes,
  FiltresCommentaires,
  IdCommentaire,
  IdCompte,
  IdOption,
  IdSon,
  IdSondage,
  Page,
  PageDe,
  PorteeCommentaires,
  ResumeSondage,
  Sondage,
  StatutSondage,
  Votant,
  Vote,
} from "../../src/index.js";

function memeVotant(a: Votant, b: Votant): boolean {
  return (
    (a.compteId !== null && a.compteId === b.compteId) ||
    (a.inviteId !== null && a.inviteId === b.inviteId)
  );
}

function dansPortee(commentaire: Commentaire, portee: PorteeCommentaires): boolean {
  switch (portee.type) {
    case "tout": {
      return true;
    }
    case "public": {
      return commentaire.partageId === null;
    }
    case "partage": {
      return (
        commentaire.partageId === portee.partageId || commentaire.compteId === portee.artisteId
      );
    }
  }
}

function retenu(commentaire: Commentaire, filtres: FiltresCommentaires): boolean {
  const { versionId, depuisMs, jusquAMs, apres } = filtres;
  return (
    (versionId === undefined || commentaire.versionId === versionId) &&
    (depuisMs === undefined || commentaire.positionMs >= depuisMs) &&
    (jusquAMs === undefined || commentaire.positionMs <= jusquAMs) &&
    (apres === undefined ||
      commentaire.positionMs > apres.positionMs ||
      (commentaire.positionMs === apres.positionMs && commentaire.id > apres.id))
  );
}

export class CommentairesEnMemoire implements DepotCommentaires {
  readonly lignes = new Map<IdCommentaire, Commentaire>();

  ajouter(commentaire: Commentaire): Promise<void> {
    this.lignes.set(commentaire.id, commentaire);
    return Promise.resolve();
  }

  trouverParId(id: IdCommentaire): Promise<Commentaire | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  supprimer(id: IdCommentaire): Promise<void> {
    this.lignes.delete(id);
    return Promise.resolve();
  }

  lister(
    sonId: IdSon,
    portee: PorteeCommentaires,
    filtres: FiltresCommentaires,
    limit: number,
  ): Promise<readonly Commentaire[]> {
    const trouves = [...this.lignes.values()]
      .filter(
        (commentaire) =>
          commentaire.sonId === sonId &&
          dansPortee(commentaire, portee) &&
          retenu(commentaire, filtres),
      )
      .toSorted((a, b) => a.positionMs - b.positionMs || a.id.localeCompare(b.id));
    return Promise.resolve(trouves.slice(0, limit));
  }

  aCommente(sonId: IdSon, votant: Votant): Promise<boolean> {
    return Promise.resolve(
      [...this.lignes.values()].some(
        (commentaire) => commentaire.sonId === sonId && memeVotant(commentaire, votant),
      ),
    );
  }

  compterDuVotant(sonIds: readonly IdSon[], votant: Votant): Promise<ReadonlyMap<IdSon, number>> {
    const resultat = new Map<IdSon, number>();
    for (const commentaire of this.lignes.values()) {
      if (!sonIds.includes(commentaire.sonId) || !memeVotant(commentaire, votant)) continue;
      resultat.set(commentaire.sonId, (resultat.get(commentaire.sonId) ?? 0) + 1);
    }
    return Promise.resolve(resultat);
  }
  compterParSon(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>> {
    const resultat = new Map<IdSon, number>();
    for (const commentaire of this.lignes.values()) {
      if (!sonIds.includes(commentaire.sonId)) continue;
      resultat.set(commentaire.sonId, (resultat.get(commentaire.sonId) ?? 0) + 1);
    }
    return Promise.resolve(resultat);
  }
}

export class VotesEnMemoire implements DepotVotes {
  readonly lignes: Vote[] = [];

  ajouter(vote: Vote): Promise<void> {
    if (
      this.lignes.some((ligne) => ligne.sondageId === vote.sondageId && memeVotant(ligne, vote))
    ) {
      return Promise.reject(new DejaVote());
    }
    this.lignes.push(vote);
    return Promise.resolve();
  }

  trouver(sondageId: IdSondage, votant: Votant): Promise<Vote | null> {
    const vote = this.lignes.find(
      (ligne) => ligne.sondageId === sondageId && memeVotant(ligne, votant),
    );
    return Promise.resolve(vote ?? null);
  }

  changer(vote: Vote): Promise<void> {
    const index = this.lignes.findIndex(
      (ligne) => ligne.sondageId === vote.sondageId && memeVotant(ligne, vote),
    );
    if (index !== -1) this.lignes[index] = vote;
    return Promise.resolve();
  }

  compter(sondageId: IdSondage): Promise<ReadonlyMap<IdOption, number>> {
    const compte = new Map<IdOption, number>();
    for (const vote of this.lignes.filter((ligne) => ligne.sondageId === sondageId)) {
      compte.set(vote.optionId, (compte.get(vote.optionId) ?? 0) + 1);
    }
    return Promise.resolve(compte);
  }
}

export class SondagesEnMemoire implements DepotSondages {
  readonly lignes = new Map<IdSondage, Sondage>();

  constructor(private readonly votes: VotesEnMemoire) {}

  ajouter(sondage: Sondage): Promise<void> {
    this.lignes.set(sondage.id, sondage);
    return Promise.resolve();
  }

  trouverParId(id: IdSondage): Promise<Sondage | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  lister(
    artisteId: IdCompte,
    statut: StatutSondage | undefined,
    maintenant: Date,
    page: Page,
  ): Promise<PageDe<ResumeSondage>> {
    const retenus = [...this.lignes.values()]
      .filter(
        (sondage) =>
          sondage.artisteId === artisteId &&
          (statut === undefined || statutSondage(sondage, maintenant) === statut),
      )
      .toSorted((a, b) => b.creeLe.getTime() - a.creeLe.getTime());
    const debut = (page.page - 1) * page.limit;
    return Promise.resolve({
      elements: retenus.slice(debut, debut + page.limit).map((sondage) => ({
        sondage,
        votants: this.votes.lignes.filter((vote) => vote.sondageId === sondage.id).length,
      })),
      total: retenus.length,
    });
  }

  clore(id: IdSondage, closLe: Date): Promise<boolean> {
    const sondage = this.lignes.get(id);
    if (sondage?.closLe !== null) return Promise.resolve(false);
    this.lignes.set(id, { ...sondage, closLe });
    return Promise.resolve(true);
  }
}
