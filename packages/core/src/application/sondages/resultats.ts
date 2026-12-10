import { ResultatsNonVisibles, SondageDejaClos } from "../../domain/erreurs.js";
import { statutSondage } from "../../domain/sondages/sondage.js";
import { accesAuSondage, exigerLecture } from "../avis/acces.js";
import { exigerCompte } from "../identite.js";

import { sondageDuProprietaire, totalVotes, vueSondage } from "./vues.js";

import type { StatutSondage } from "../../domain/sondages/sondage.js";
import type { IdOption, IdSondage } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotSondages, DepotVotes, ResumeSondage } from "../ports/depots.js";
import type { Horloge } from "../ports/services.js";
import type { DependancesSondage } from "./lire-sondage.js";

export interface ResultatOption {
  readonly id: IdOption;
  readonly libelle: string;
  readonly votes: number;
}

export interface Resultats {
  readonly sondageId: IdSondage;
  readonly statut: StatutSondage;
  readonly votants: number;
  readonly options: readonly ResultatOption[];
}

/**
 * Contrat, ligne 73 : l'artiste voit toujours les résultats ; un proche,
 * seulement après avoir voté et si l'artiste l'a permis (R3). En aveugle, il
 * les lit avec ses propres lettres.
 */
export class LireResultats {
  constructor(private readonly dependances: DependancesSondage) {}

  async executer(identite: Identite, id: IdSondage): Promise<Resultats> {
    const maintenant = this.dependances.horloge.maintenant();
    const acces = await accesAuSondage(this.dependances, identite, id, maintenant);
    exigerLecture(acces, maintenant);
    const vue = await vueSondage(this.dependances.votes, acces, identite, maintenant);
    if (!vue.resultatsVisibles) throw new ResultatsNonVisibles();
    const compte = await this.dependances.votes.compter(id);
    return {
      sondageId: id,
      statut: vue.statut,
      votants: totalVotes(compte),
      options: vue.options.map((option) => ({
        id: option.id,
        libelle: option.libelle,
        votes: compte.get(option.id) ?? 0,
      })),
    };
  }
}

export interface Cloture {
  readonly sondageId: IdSondage;
  readonly clotureLe: Date;
  readonly votants: number;
}

/** Contrat, ligne 74 : « Clore maintenant ». Un sondage déjà clos répond 409. */
export class CloreSondage {
  constructor(
    private readonly dependances: {
      readonly sondages: DepotSondages;
      readonly votes: DepotVotes;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(identite: Identite, id: IdSondage): Promise<Cloture> {
    const { sondages, votes, horloge } = this.dependances;
    const maintenant = horloge.maintenant();
    const sondage = await sondageDuProprietaire(sondages, identite, id);
    if (statutSondage(sondage, maintenant) === "clos" || !(await sondages.clore(id, maintenant))) {
      throw new SondageDejaClos();
    }
    return { sondageId: id, clotureLe: maintenant, votants: totalVotes(await votes.compter(id)) };
  }
}

/** Une ligne de l'écran 14, avec le statut du moment. */
export interface LigneSondage extends ResumeSondage {
  readonly statut: StatutSondage;
}

/** Contrat, ligne 69 : les sondages de l'artiste, ouverts ou clos. */
export class ListerSondages {
  constructor(
    private readonly dependances: {
      readonly sondages: DepotSondages;
      readonly horloge: Horloge;
    },
  ) {}

  async executer(
    identite: Identite,
    statut: StatutSondage | undefined,
    page: Page,
  ): Promise<PageDe<LigneSondage>> {
    const compte = exigerCompte(identite);
    const { sondages, horloge } = this.dependances;
    const maintenant = horloge.maintenant();
    const resultat = await sondages.lister(compte.id, statut, maintenant, page);
    return {
      total: resultat.total,
      elements: resultat.elements.map((ligne) => ({
        ...ligne,
        statut: statutSondage(ligne.sondage, maintenant),
      })),
    };
  }
}
