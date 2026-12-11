import { verifierInfosProjet } from "../../domain/projets/projet.js";
import { exigerCompte } from "../identite.js";
import { avecPochettes } from "../pochettes.js";
import { exigerArtiste } from "../sons/acces.js";

import { projetDuProprietaire } from "./acces.js";
import { detaillerProjet } from "./vues.js";

import type { InfosProjet, Projet, TypeProjet } from "../../domain/projets/projet.js";
import type { Genre, Visibilite } from "../../domain/sons/son.js";
import type { IdProjet } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { FiltresProjets, ResumeProjet } from "../ports/depots.js";
import type { GenerateurIds, Horloge, UrlSignee } from "../ports/services.js";
import type { DependancesVuesProjet, ProjetDetaille } from "./vues.js";

/** Champs d'un projet tels qu'ils arrivent de l'API (PATCH : tous facultatifs). */
export interface ChampsProjet {
  readonly titre?: string;
  readonly type?: TypeProjet;
  readonly sortiePrevueLe?: string | null;
  readonly genre?: Genre | null;
  readonly description?: string | null;
  readonly visibilite?: Visibilite;
  readonly placesVisees?: number;
}

/** Les champs fournis, propres ; une clé absente reste absente. */
function versInfos(champs: ChampsProjet): Partial<InfosProjet> {
  return Object.fromEntries(
    Object.entries({ ...champs, titre: champs.titre?.trim() }).filter(
      ([, valeur]) => valeur !== undefined,
    ),
  );
}

/** Contrat, ligne 43 (écran 10) : un EP ou un album, privé tant qu'on ne dit rien. */
export class CreerProjet {
  constructor(
    private readonly dependances: DependancesVuesProjet & {
      readonly horloge: Horloge;
      readonly ids: GenerateurIds;
    },
  ) {}

  async executer(
    identite: Identite,
    champs: ChampsProjet & { readonly titre: string; readonly type: TypeProjet },
  ): Promise<ProjetDetaille> {
    const compte = exigerArtiste(identite, "Seul un compte d'artiste peut créer un projet.");
    const projet: Projet = {
      id: this.dependances.ids.generer("projet"),
      artisteId: compte.id,
      sortiePrevueLe: null,
      genre: null,
      description: null,
      visibilite: "privee",
      placesVisees: null,
      ...versInfos(champs),
      titre: champs.titre.trim(),
      type: champs.type,
      pochetteCle: null,
      valideLe: null,
      creeLe: this.dependances.horloge.maintenant(),
    };
    verifierInfosProjet(projet);
    await this.dependances.projets.ajouter(projet);
    return await detaillerProjet(this.dependances, projet);
  }
}

/** Contrat, ligne 44 (écrans 2 et 6) : mes projets, jamais ceux d'un autre. */
export class ListerProjets {
  constructor(private readonly dependances: DependancesVuesProjet) {}

  async executer(
    identite: Identite,
    filtres: FiltresProjets,
    page: Page,
  ): Promise<PageDe<ResumeProjet & { readonly pochette: UrlSignee | null }>> {
    const compte = exigerCompte(identite);
    const resultat = await this.dependances.projets.lister(compte.id, filtres, page);
    const elements = await avecPochettes(
      this.dependances.stockage,
      resultat.elements,
      (resume) => resume.projet.pochetteCle,
    );
    return { ...resultat, elements };
  }
}

/** Contrat, ligne 45. */
export class LireProjet {
  constructor(private readonly dependances: DependancesVuesProjet) {}

  async executer(identite: Identite, id: IdProjet): Promise<ProjetDetaille> {
    const projet = await projetDuProprietaire(this.dependances.projets, identite, id);
    return await detaillerProjet(this.dependances, projet);
  }
}

/**
 * Contrat, ligne 46 (écran 10). Les infos restent modifiables quand la
 * tracklist est validée : R8 ne fige que la liste des sons.
 */
export class ModifierProjet {
  constructor(private readonly dependances: DependancesVuesProjet) {}

  async executer(identite: Identite, id: IdProjet, champs: ChampsProjet): Promise<ProjetDetaille> {
    const projet = await projetDuProprietaire(this.dependances.projets, identite, id);
    const modifie: Projet = { ...projet, ...versInfos(champs) };
    verifierInfosProjet(modifie);
    await this.dependances.projets.enregistrer(modifie);
    return await detaillerProjet(this.dependances, modifie);
  }
}

/** Contrat, ligne 47 : le projet disparaît, ses sons restent dans « Sons ». */
export class SupprimerProjet {
  constructor(private readonly dependances: DependancesVuesProjet) {}

  async executer(identite: Identite, id: IdProjet): Promise<void> {
    const projet = await projetDuProprietaire(this.dependances.projets, identite, id);
    await this.dependances.projets.supprimer(projet.id);
    if (projet.pochetteCle !== null) {
      await this.dependances.stockage.supprimerDossier(projet.pochetteCle);
    }
  }
}
