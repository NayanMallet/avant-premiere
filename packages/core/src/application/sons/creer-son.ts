import { LIBELLE_VERSION_PRINCIPALE, verifierInfos } from "../../domain/sons/son.js";
import { preferencesDe } from "../preferences/preferences.js";

import { exigerArtiste } from "./acces.js";
import { infosCompletes } from "./champs.js";

import type { Son, Visibilite } from "../../domain/sons/son.js";
import type { Version } from "../../domain/versions/version.js";
import type { Identite } from "../identite.js";
import type { DepotPreferences, UniteDeTravail } from "../ports/depots.js";
import type { GenerateurIds, Horloge } from "../ports/services.js";
import type { ChampsSon } from "./champs.js";

export interface DemandeCreationSon extends ChampsSon {
  readonly titre: string;
  readonly visibilite: Visibilite;
}

export interface SonCree {
  readonly son: Son;
  readonly principale: Version;
}

/**
 * Contrat, ligne 29 (écran 7) : créer un son et sa version principale, qui
 * attend son fichier audio (`PUT /versions/{id}/audio`). Les champs absents
 * prennent les préférences de l'artiste (genre, commentaires, votes,
 * téléchargement).
 */
export class CreerSon {
  constructor(
    private readonly dependances: {
      readonly uniteDeTravail: UniteDeTravail;
      readonly preferences: DepotPreferences;
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
    },
  ) {}

  async executer(demande: DemandeCreationSon, identite: Identite): Promise<SonCree> {
    const artiste = exigerArtiste(identite);
    const { ids, horloge, uniteDeTravail } = this.dependances;
    const { nouveauxSons } = await preferencesDe(this.dependances.preferences, artiste.id);
    const infos = infosCompletes(demande.titre.trim(), demande.visibilite, {
      commentairesAutorises: nouveauxSons.commentairesAutorises,
      votesAutorises: nouveauxSons.votesAutorises,
      telechargementAutorise: nouveauxSons.telechargementAutorise,
      ...(nouveauxSons.genre === null ? {} : { genre: nouveauxSons.genre }),
      ...demande,
    });
    verifierInfos(infos, null);

    const maintenant = horloge.maintenant();
    const son: Son = {
      ...infos,
      id: ids.generer("son"),
      artisteId: artiste.id,
      versionPrincipaleId: ids.generer("version"),
      pochetteCle: null,
      creeLe: maintenant,
    };
    const principale: Version = {
      id: son.versionPrincipaleId,
      sonId: son.id,
      libelle: LIBELLE_VERSION_PRINCIPALE,
      position: 0,
      statut: "attente_audio",
      dureeMs: null,
      cleOriginal: null,
      cleEcoute: null,
      cleFormeOnde: null,
      messageEchec: null,
      ecouteeLe: null,
      ajouteeLe: maintenant,
    };
    await uniteDeTravail.executer(async (depots) => {
      await depots.sons.ajouter(son);
      await depots.versions.ajouter(principale);
    });
    return { son, principale };
  }
}
