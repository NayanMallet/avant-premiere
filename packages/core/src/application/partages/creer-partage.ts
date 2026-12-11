import { SonPasPret } from "../../domain/erreurs.js";
import {
  expirationDans,
  OCTETS_JETON_PARTAGE,
  REGLAGES_PARTAGE_PAR_DEFAUT,
  verifierExpiration,
} from "../../domain/partages/partage.js";
import { preferencesDe } from "../preferences/preferences.js";
import { projetDuProprietaire } from "../projets/acces.js";
import { sondageDuProprietaire } from "../sondages/vues.js";
import { exigerArtiste, sonDuProprietaire } from "../sons/acces.js";
import { principaleDe } from "../sons/vues.js";

import { sonIdsDuPartage, sonsEcoutablesDuProjet } from "./sons-du-partage.js";
import { cibleInexistante, vuePartage } from "./vues.js";

import type { CiblePartage, Partage, TypeCible } from "../../domain/partages/partage.js";
import type { PreferencesPartages } from "../../domain/preferences/preferences.js";
import type { IdProjet, IdSon, IdSondage } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type {
  DepotArtistes,
  DepotPartages,
  DepotPreferences,
  DepotProjets,
  DepotSondages,
  DepotSons,
  DepotVersions,
} from "../ports/depots.js";
import type {
  AdressesWeb,
  ChiffreurJetons,
  GenerateurIds,
  GenerateurJetons,
  Horloge,
  StockageFichiers,
} from "../ports/services.js";
import type { VuePartage } from "./vues.js";

/** CreationPartage : les champs absents prennent les préférences de l'artiste (ligne 12). */
export interface DemandeCreationPartage {
  readonly cible: { readonly type: TypeCible; readonly id: string };
  readonly expireLe?: Date | null;
  readonly ecoutesMax?: number | null;
  readonly commentairesAutorises?: boolean;
  readonly anonymatAutorise?: boolean;
  readonly aveugle?: boolean;
  readonly sondageId?: IdSondage | null;
}

/**
 * Contrat, ligne 55 (écrans 2 et 4) : un lien privé vers un son prêt (R12),
 * ou vers un projet dont au moins un son non écarté est prêt ; avec,
 * au besoin, un sondage de l'artiste à proposer aux proches. Le jeton
 * tire 128 bits d'aléa, jamais dérivés du titre ; seuls son empreinte et sa
 * copie chiffrée sont gardés.
 */
export class CreerPartage {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly sondages: DepotSondages;
      readonly projets: DepotProjets;
      readonly artistes: DepotArtistes;
      readonly preferences: DepotPreferences;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
      readonly jetons: GenerateurJetons;
      readonly chiffreur: ChiffreurJetons;
      readonly adresses: AdressesWeb;
      readonly stockage: Pick<StockageFichiers, "urlSignee">;
    },
  ) {}

  async executer(identite: Identite, demande: DemandeCreationPartage): Promise<VuePartage> {
    const compte = exigerArtiste(identite);
    const { partages, artistes, horloge, ids, jetons, chiffreur } = this.dependances;
    const cible = await this.cibleEcoutable(identite, demande.cible);
    const sondageId = demande.sondageId ?? null;
    if (sondageId !== null)
      await sondageDuProprietaire(this.dependances.sondages, identite, sondageId);

    const maintenant = horloge.maintenant();
    const profil = await artistes.trouverParCompte(compte.id);
    const { partages: defauts } = await preferencesDe(this.dependances.preferences, compte.id);
    const jeton = jetons.generer(OCTETS_JETON_PARTAGE);
    const partage: Partage = {
      id: ids.generer("partage"),
      artisteId: compte.id,
      nomSceneArtiste: profil?.nomScene ?? "",
      cible,
      empreinteJeton: jetons.empreinte(jeton),
      jetonChiffre: chiffreur.chiffrer(jeton),
      sondageId,
      revoqueLe: null,
      motifRevocation: null,
      masqueLe: null,
      ecoutesUtilisees: 0,
      creeLe: maintenant,
      ...reglages(demande, defauts, maintenant),
    };
    await partages.ajouter(partage);
    return vuePartage(this.dependances, partage, maintenant);
  }

  /** La cible, à l'artiste et prête à écouter ; un sondage seul ne se partage pas encore (M4b). */
  private async cibleEcoutable(
    identite: Identite,
    cible: DemandeCreationPartage["cible"],
  ): Promise<CiblePartage> {
    const { sons, versions, projets } = this.dependances;
    if (cible.type === "son") {
      const son = await sonDuProprietaire(sons, identite, cible.id as IdSon);
      if (principaleDe(son, await versions.listerDuSon(son.id)).statut !== "pret") {
        throw new SonPasPret();
      }
      return { type: "son", id: son.id };
    }
    if (cible.type === "sondage") cibleInexistante();
    const projet = await projetDuProprietaire(projets, identite, cible.id as IdProjet);
    const cibleProjet: CiblePartage = { type: "projet", id: projet.id };
    const ids = await sonIdsDuPartage(this.dependances, { cible: cibleProjet });
    if ((await sonsEcoutablesDuProjet(this.dependances, projet, ids)).length === 0) {
      throw new SonPasPret();
    }
    return cibleProjet;
  }
}

type Reglages = Pick<
  Partage,
  "expireLe" | "ecoutesMax" | "commentairesAutorises" | "anonymatAutorise" | "aveugle"
>;

/**
 * Les réglages demandés, complétés par les préférences ; l'expiration doit
 * être à venir. Les préférences ne règlent pas les commentaires d'un lien :
 * ils restent ouverts par défaut, comme sur l'écran 4.
 */
function reglages(
  demande: DemandeCreationPartage,
  defauts: PreferencesPartages,
  maintenant: Date,
): Reglages {
  const expireLe =
    demande.expireLe === undefined
      ? expirationDans(maintenant, defauts.expirationJours)
      : demande.expireLe;
  verifierExpiration(expireLe, maintenant);
  return {
    expireLe,
    ecoutesMax: demande.ecoutesMax === undefined ? defauts.ecoutesMax : demande.ecoutesMax,
    commentairesAutorises:
      demande.commentairesAutorises ?? REGLAGES_PARTAGE_PAR_DEFAUT.commentairesAutorises,
    anonymatAutorise: demande.anonymatAutorise ?? defauts.anonymatAutorise,
    aveugle: demande.aveugle ?? defauts.aveugle,
  };
}
