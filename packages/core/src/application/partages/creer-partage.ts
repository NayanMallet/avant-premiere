import { SonPasPret } from "../../domain/erreurs.js";
import {
  expirationParDefaut,
  OCTETS_JETON_PARTAGE,
  REGLAGES_PARTAGE_PAR_DEFAUT,
  verifierExpiration,
} from "../../domain/partages/partage.js";
import { exigerArtiste, sonDuProprietaire } from "../sons/acces.js";
import { principaleDe } from "../sons/vues.js";

import { cibleInexistante, vuePartage } from "./vues.js";

import type { Partage, TypeCible } from "../../domain/partages/partage.js";
import type { IdSon, IdSondage } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { DepotArtistes, DepotPartages, DepotSons, DepotVersions } from "../ports/depots.js";
import type {
  AdressesWeb,
  ChiffreurJetons,
  GenerateurIds,
  GenerateurJetons,
  Horloge,
} from "../ports/services.js";
import type { VuePartage } from "./vues.js";

/** CreationPartage : les champs absents prennent les réglages par défaut de l'écran 4. */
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
 * Contrat, ligne 55 (écran 4) : un lien privé vers un son prêt (R12). Le jeton
 * tire 128 bits d'aléa, jamais dérivés du titre ; seuls son empreinte et sa
 * copie chiffrée sont gardés.
 */
export class CreerPartage {
  constructor(
    private readonly dependances: {
      readonly partages: DepotPartages;
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
      readonly artistes: DepotArtistes;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
      readonly jetons: GenerateurJetons;
      readonly chiffreur: ChiffreurJetons;
      readonly adresses: AdressesWeb;
    },
  ) {}

  async executer(identite: Identite, demande: DemandeCreationPartage): Promise<VuePartage> {
    const compte = exigerArtiste(identite);
    const { partages, sons, versions, artistes, horloge, ids, jetons, chiffreur } =
      this.dependances;
    // Jalon M3 : seuls les sons se partagent ; aucun sondage ne peut encore être associé.
    if (demande.cible.type !== "son" || (demande.sondageId ?? null) !== null) cibleInexistante();
    const son = await sonDuProprietaire(sons, identite, demande.cible.id as IdSon);
    if (principaleDe(son, await versions.listerDuSon(son.id)).statut !== "pret") {
      throw new SonPasPret();
    }

    const maintenant = horloge.maintenant();
    const profil = await artistes.trouverParCompte(compte.id);
    const jeton = jetons.generer(OCTETS_JETON_PARTAGE);
    const partage: Partage = {
      id: ids.generer("partage"),
      artisteId: compte.id,
      nomSceneArtiste: profil?.nomScene ?? "",
      cible: { type: "son", id: son.id },
      empreinteJeton: jetons.empreinte(jeton),
      jetonChiffre: chiffreur.chiffrer(jeton),
      sondageId: null,
      revoqueLe: null,
      motifRevocation: null,
      ecoutesUtilisees: 0,
      creeLe: maintenant,
      ...reglages(demande, maintenant),
    };
    await partages.ajouter(partage);
    return vuePartage(this.dependances, partage, maintenant);
  }
}

type Reglages = Pick<
  Partage,
  "expireLe" | "ecoutesMax" | "commentairesAutorises" | "anonymatAutorise" | "aveugle"
>;

/** Les réglages demandés, complétés par ceux de l'écran 4 ; l'expiration doit être à venir. */
function reglages(demande: DemandeCreationPartage, maintenant: Date): Reglages {
  const defauts = REGLAGES_PARTAGE_PAR_DEFAUT;
  const expireLe =
    demande.expireLe === undefined ? expirationParDefaut(maintenant) : demande.expireLe;
  verifierExpiration(expireLe, maintenant);
  return {
    expireLe,
    ecoutesMax: demande.ecoutesMax === undefined ? defauts.ecoutesMax : demande.ecoutesMax,
    commentairesAutorises: demande.commentairesAutorises ?? defauts.commentairesAutorises,
    anonymatAutorise: demande.anonymatAutorise ?? defauts.anonymatAutorise,
    aveugle: demande.aveugle ?? defauts.aveugle,
  };
}
