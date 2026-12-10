import { AccesRefuse, RessourceIntrouvable } from "../../domain/erreurs.js";
import { exigerOption, exigerOuvert } from "../../domain/sondages/sondage.js";
import { accesAuSondage, exigerAction } from "../avis/acces.js";
import { exigerAuditeur } from "../ecoutes/acces.js";

import type { Sondage, Vote } from "../../domain/sondages/sondage.js";
import type { IdSondage } from "../../domain/valeurs/identifiants.js";
import type { AccesSondage } from "../avis/acces.js";
import type { Identite } from "../identite.js";
import type { DependancesSondage } from "./lire-sondage.js";

/** Le vote, et si son auteur peut maintenant voir les résultats (R3). */
export interface VoteEnregistre {
  readonly vote: Vote;
  readonly resultatsVisibles: boolean;
}

function enregistre(vote: Vote, sondage: Sondage): VoteEnregistre {
  return { vote, resultatsVisibles: sondage.resultatsVisibles === "apres_vote" };
}

/** Ce que partagent voter et changer son vote : accès, lien vivant, sondage ouvert. */
async function preparerVote(
  dependances: DependancesSondage,
  identite: Identite,
  id: IdSondage,
  maintenant: Date,
): Promise<AccesSondage> {
  const acces = await accesAuSondage(dependances, identite, id, maintenant);
  if (acces.proprietaire) {
    throw new AccesRefuse("Tes proches votent ; toi, tu suis les résultats.");
  }
  exigerAction(acces, maintenant);
  exigerOuvert(acces.sondage, maintenant);
  return acces;
}

/**
 * Contrat, ligne 71 : LA règle de la fiche projet, un vote par personne et par
 * sondage (R1). L'unicité est tenue par la base, pas par une lecture préalable.
 */
export class Voter {
  constructor(private readonly dependances: DependancesSondage) {}

  async executer(identite: Identite, id: IdSondage, optionId: string): Promise<VoteEnregistre> {
    const maintenant = this.dependances.horloge.maintenant();
    const { sondage } = await preparerVote(this.dependances, identite, id, maintenant);
    const option = exigerOption(sondage, optionId);
    const vote: Vote = {
      sondageId: sondage.id,
      optionId: option.id,
      ...exigerAuditeur(identite),
      voteLe: maintenant,
    };
    await this.dependances.votes.ajouter(vote);
    return enregistre(vote, sondage);
  }
}

/** Contrat, ligne 72 : « Changer mon vote » remplace le vote, n'en ajoute pas. */
export class ChangerVote {
  constructor(private readonly dependances: DependancesSondage) {}

  async executer(identite: Identite, id: IdSondage, optionId: string): Promise<VoteEnregistre> {
    const maintenant = this.dependances.horloge.maintenant();
    const { sondage } = await preparerVote(this.dependances, identite, id, maintenant);
    const existant = await this.dependances.votes.trouver(sondage.id, exigerAuditeur(identite));
    if (existant === null) throw new RessourceIntrouvable();
    const vote: Vote = {
      ...existant,
      optionId: exigerOption(sondage, optionId).id,
      voteLe: maintenant,
    };
    await this.dependances.votes.changer(vote);
    return enregistre(vote, sondage);
  }
}
