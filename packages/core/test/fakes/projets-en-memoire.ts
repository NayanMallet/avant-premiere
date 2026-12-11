import { decalage } from "../../src/index.js";

import type {
  DepotProjets,
  DepotStatistiques,
  Ecoute,
  EcouteObservee,
  IdEcoute,
  IdInvite,
  Invite,
  FiltresProjets,
  IdCompte,
  IdProjet,
  IdSon,
  IdVersion,
  OptionSondage,
  Page,
  PageDe,
  Periode,
  Projet,
  ProjetDuSon,
  ResumeProjet,
  Segment,
  SonDuProjet,
} from "../../src/index.js";
import type { SondagesEnMemoire, VotesEnMemoire } from "./avis-en-memoire.js";

const COMPARER_PROJETS: Readonly<Record<FiltresProjets["tri"], (a: Projet, b: Projet) => number>> =
  {
    "-creeLe": (a, b) => b.creeLe.getTime() - a.creeLe.getTime(),
    creeLe: (a, b) => a.creeLe.getTime() - b.creeLe.getTime(),
    titre: (a, b) => a.titre.localeCompare(b.titre, "fr"),
  };

export class ProjetsEnMemoire implements DepotProjets {
  readonly lignes = new Map<IdProjet, Projet>();
  readonly sons = new Map<IdProjet, readonly SonDuProjet[]>();

  ajouter(projet: Projet): Promise<void> {
    this.lignes.set(projet.id, projet);
    return Promise.resolve();
  }

  trouverParId(id: IdProjet): Promise<Projet | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  listerIds(artisteId: IdCompte): Promise<readonly IdProjet[]> {
    return Promise.resolve(
      [...this.lignes.values()].filter((p) => p.artisteId === artisteId).map((p) => p.id),
    );
  }

  listerPublics(artisteId: IdCompte, depuis: string | null, page: Page): Promise<PageDe<Projet>> {
    const publics = [...this.lignes.values()]
      .filter((p) => p.artisteId === artisteId && p.visibilite !== "privee")
      .filter((p) => depuis === null || (p.sortiePrevueLe !== null && p.sortiePrevueLe >= depuis))
      .sort((a, b) => (a.sortiePrevueLe ?? "9999").localeCompare(b.sortiePrevueLe ?? "9999"));
    const debut = decalage(page);
    return Promise.resolve({
      elements: publics.slice(debut, debut + page.limit),
      total: publics.length,
    });
  }

  enregistrer(projet: Projet): Promise<void> {
    if (this.lignes.has(projet.id)) this.lignes.set(projet.id, projet);
    return Promise.resolve();
  }

  supprimer(id: IdProjet): Promise<void> {
    this.lignes.delete(id);
    this.sons.delete(id);
    return Promise.resolve();
  }

  lister(artisteId: IdCompte, filtres: FiltresProjets, page: Page): Promise<PageDe<ResumeProjet>> {
    const resumes = [...this.lignes.values()]
      .filter((projet) => projet.artisteId === artisteId)
      .filter((projet) => filtres.type === undefined || projet.type === filtres.type)
      .toSorted(COMPARER_PROJETS[filtres.tri])
      .map((projet) => ({ projet, sons: this.sons.get(projet.id)?.length ?? 0 }));
    const debut = decalage(page);
    return Promise.resolve({
      elements: resumes.slice(debut, debut + page.limit),
      total: resumes.length,
    });
  }

  listerSons(projetId: IdProjet): Promise<readonly SonDuProjet[]> {
    return Promise.resolve(
      (this.sons.get(projetId) ?? []).toSorted((a, b) => a.position - b.position),
    );
  }

  remplacerSons(projetId: IdProjet, sons: readonly SonDuProjet[]): Promise<void> {
    this.sons.set(projetId, sons);
    return Promise.resolve();
  }

  projetsDuSon(sonId: IdSon): Promise<readonly ProjetDuSon[]> {
    return Promise.resolve(
      [...this.lignes.values()].toSorted(COMPARER_PROJETS["-creeLe"]).flatMap((projet) => {
        const entree = this.sons.get(projet.id)?.find((son) => son.sonId === sonId);
        return entree === undefined ? [] : [{ projet, decision: entree.decision }];
      }),
    );
  }

  /** Les sons supprimés quittent les projets (cascade en base). */
  oublierSon(sonId: IdSon): void {
    for (const [projetId, sons] of this.sons) {
      this.sons.set(
        projetId,
        sons.filter((son) => son.sonId !== sonId),
      );
    }
  }
}

/** Les statistiques tirées des faux dépôts : écoutes, segments, invités, votes. */
export class StatistiquesEnMemoire implements DepotStatistiques {
  constructor(
    private readonly sources: {
      readonly ecoutes: { readonly lignes: ReadonlyMap<IdEcoute, Ecoute> };
      readonly segments: { readonly lignes: ReadonlyMap<string, Segment> };
      readonly invites: { readonly lignes: ReadonlyMap<IdInvite, Invite> };
      readonly sondages: SondagesEnMemoire;
      readonly votes: VotesEnMemoire;
      readonly versionsDuSon: (sonId: IdSon) => readonly IdVersion[];
    },
  ) {}

  ecoutes(sonIds: readonly IdSon[], periode: Periode): Promise<readonly EcouteObservee[]> {
    const { ecoutes, segments, invites } = this.sources;
    const resultat = [...ecoutes.lignes.values()]
      .filter((ecoute) => sonIds.includes(ecoute.sonId))
      .filter((ecoute) => periode.depuis === null || ecoute.ouverteLe >= periode.depuis)
      .filter((ecoute) => periode.jusqua === null || ecoute.ouverteLe <= periode.jusqua)
      .map((ecoute) => ({
        sonId: ecoute.sonId,
        auditeur: ecoute.compteId ?? ecoute.inviteId ?? "",
        anonyme: ecoute.inviteId !== null && invites.lignes.get(ecoute.inviteId)?.anonyme === true,
        passages: [...segments.lignes.values()]
          .filter((segment) => segment.ecouteId === ecoute.id)
          .toSorted((a, b) => a.numero - b.numero)
          .flatMap((segment) =>
            segment.passages.map((passage) => ({ ...passage, versionId: segment.versionId })),
          ),
      }));
    return Promise.resolve(resultat);
  }

  votesParSon(sonIds: readonly IdSon[]): Promise<ReadonlyMap<IdSon, number>> {
    const resultat = new Map<IdSon, number>();
    for (const sonId of sonIds) {
      const versions = this.sources.versionsDuSon(sonId);
      const total = this.votesSi(
        (option) =>
          (option.cible.type === "version" && versions.includes(option.cible.versionId)) ||
          (option.cible.type === "extrait" && option.cible.sonId === sonId),
      );
      if (total > 0) resultat.set(sonId, total);
    }
    return Promise.resolve(resultat);
  }

  votesParVersion(sonId: IdSon): Promise<ReadonlyMap<IdVersion, number>> {
    const resultat = new Map<IdVersion, number>();
    for (const versionId of this.sources.versionsDuSon(sonId)) {
      const total = this.votesSi(
        (option) => option.cible.type === "version" && option.cible.versionId === versionId,
      );
      if (total > 0) resultat.set(versionId, total);
    }
    return Promise.resolve(resultat);
  }

  private votesSi(garder: (option: OptionSondage) => boolean): number {
    const options = new Set(
      [...this.sources.sondages.lignes.values()]
        .flatMap((sondage) => sondage.options)
        .filter(garder)
        .map((option) => option.id),
    );
    return this.sources.votes.lignes.filter((vote) => options.has(vote.optionId)).length;
  }
}
