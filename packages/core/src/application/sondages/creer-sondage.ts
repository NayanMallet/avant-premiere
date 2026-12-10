import { ValeursInvalides } from "../../domain/erreurs.js";
import {
  normaliserLibelle,
  normaliserQuestion,
  verifierCloture,
  verifierExtrait,
  verifierNombreOptions,
} from "../../domain/sondages/sondage.js";
import { exigerArtiste, sonDuProprietaire, versionDuProprietaire } from "../sons/acces.js";
import { principaleDe } from "../sons/vues.js";

import type {
  CibleOption,
  OptionSondage,
  Sondage,
  VisibiliteResultats,
} from "../../domain/sondages/sondage.js";
import type { IdSon, IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotSondages, DepotSons, DepotVersions } from "../ports/depots.js";
import type { GenerateurIds, Horloge } from "../ports/services.js";

export type DemandeOption =
  | { readonly libelle: string; readonly versionId: IdVersion }
  | {
      readonly libelle: string;
      readonly sonId: IdSon;
      readonly debutMs: number;
      readonly finMs: number;
    };

export interface DemandeCreationSondage {
  readonly question: string;
  readonly options: readonly DemandeOption[];
  readonly aveugle?: boolean;
  readonly clotureLe?: Date | null;
  readonly resultatsVisibles?: VisibiliteResultats;
}

interface Dependances {
  readonly sondages: DepotSondages;
  readonly sons: DepotSons;
  readonly versions: DepotVersions;
  readonly horloge: Horloge;
  readonly ids: GenerateurIds;
}

/**
 * Contrat, ligne 68 (écran 14) : départager deux à quatre mixes ou extraits.
 * Chaque option désigne une version prête ou un passage d'un son de l'artiste,
 * jamais ceux d'un autre (404, OWASP API1).
 */
export class CreerSondage {
  constructor(private readonly dependances: Dependances) {}

  async executer(identite: Identite, demande: DemandeCreationSondage): Promise<Sondage> {
    const compte = exigerArtiste(identite);
    const { sondages, horloge, ids } = this.dependances;
    const maintenant = horloge.maintenant();
    const question = normaliserQuestion(demande.question);
    verifierNombreOptions(demande.options.length);
    const clotureLe = demande.clotureLe ?? null;
    verifierCloture(clotureLe, maintenant);
    const options: OptionSondage[] = [];
    for (const [index, option] of demande.options.entries()) {
      options.push({
        id: ids.generer("option"),
        libelle: normaliserLibelle(option.libelle, index),
        cible: await this.cible(identite, option, index),
      });
    }
    const sondage: Sondage = {
      id: ids.generer("sondage"),
      artisteId: compte.id,
      question,
      options,
      aveugle: demande.aveugle ?? false,
      clotureLe,
      closLe: null,
      resultatsVisibles: demande.resultatsVisibles ?? "apres_vote",
      creeLe: maintenant,
    };
    await sondages.ajouter(sondage);
    return sondage;
  }

  private async cible(
    identite: Identite,
    option: DemandeOption,
    index: number,
  ): Promise<CibleOption> {
    if ("versionId" in option) {
      const { version } = await versionDuProprietaire(this.dependances, identite, option.versionId);
      if (version.statut !== "pret") {
        throw ValeursInvalides.surChamp(
          `/options/${String(index)}/versionId`,
          "Cette version est encore en traitement : attends qu'elle soit prête.",
        );
      }
      return { type: "version", versionId: version.id };
    }
    const son = await sonDuProprietaire(this.dependances.sons, identite, option.sonId);
    const principale = principaleDe(son, await this.dependances.versions.listerDuSon(son.id));
    verifierExtrait(option.debutMs, option.finMs, principale.dureeMs ?? 0, index);
    return { type: "extrait", sonId: son.id, debutMs: option.debutMs, finMs: option.finMs };
  }
}
