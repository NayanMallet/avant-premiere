import { etatPartage } from "../../domain/partages/partage.js";
import { avecPochettes } from "../pochettes.js";
import { principaleDe } from "../sons/vues.js";

import { jourDe, presenterArtiste, profilPublic } from "./vues.js";

import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { Projet } from "../../domain/projets/projet.js";
import type { Slug } from "../../domain/valeurs/slug.js";
import type { Page, PageDe } from "../pagination.js";
import type {
  DepotPartages,
  DepotSons,
  DepotVersions,
  SonPublie,
  TriSonsPublics,
} from "../ports/depots.js";
import type { GenerateurJetons, UrlSignee } from "../ports/services.js";
import type { DependancesVueArtiste, PartageAvecToi, VueArtiste } from "./vues.js";

/**
 * Contrat, ligne 23 (écran 11) : la page publique d'un artiste, ouverte à
 * tous. Avec `jeton` (« voir comme un invité », écart M7g, ADR 0028), la page
 * rappelle ce que ce lien partage, s'il est de cet artiste et encore ouvert ;
 * sinon `null`, sans dire pourquoi (un jeton ne révèle rien d'un autre artiste).
 */
export class LireArtiste {
  constructor(
    private readonly dependances: DependancesVueArtiste & {
      readonly partages: DepotPartages;
      readonly jetons: GenerateurJetons;
      readonly sons: DepotSons;
    },
  ) {}

  async executer(slug: Slug, jeton?: string): Promise<VueArtiste> {
    const profil = await profilPublic(this.dependances, slug);
    const vue = await presenterArtiste(this.dependances, profil);
    if (jeton === undefined) return vue;
    return { ...vue, partageAvecToi: await this.partageAvecToi(profil, jeton) };
  }

  private async partageAvecToi(
    profil: ProfilArtiste,
    jeton: string,
  ): Promise<PartageAvecToi | null> {
    const { partages, jetons, horloge, sons, projets, stockage } = this.dependances;
    const partage = await partages.trouverParEmpreinte(jetons.empreinte(jeton));
    if (
      partage?.artisteId !== profil.compteId ||
      etatPartage(partage, horloge.maintenant()) !== "valide"
    ) {
      return null;
    }
    const cible =
      partage.cible.type === "son"
        ? await sons.trouverParId(partage.cible.id)
        : await projets.trouverParId(partage.cible.id);
    if (cible === null) return null;
    return {
      cible: partage.cible.type === "son" ? "son" : "projet",
      titre: cible.titre,
      pochette: cible.pochetteCle === null ? null : await stockage.urlSignee(cible.pochetteCle),
      partageLe: partage.creeLe,
      expireLe: partage.expireLe,
    };
  }
}

/**
 * Contrat, ligne 24 : ses sons publiés (publics, ou programmés et arrivés à
 * date), chacun avec le fichier d'écoute de sa version principale (écart M7g) :
 * un son public s'écoute depuis la page, sans écoute comptée.
 */
export class ListerSonsArtiste {
  constructor(
    private readonly dependances: DependancesVueArtiste & {
      readonly sons: DepotSons;
      readonly versions: DepotVersions;
    },
  ) {}

  async executer(
    slug: Slug,
    tri: TriSonsPublics,
    page: Page,
  ): Promise<
    PageDe<SonPublie & { readonly pochette: UrlSignee | null; readonly ecoute: UrlSignee | null }>
  > {
    const profil = await profilPublic(this.dependances, slug);
    const { sons, versions, horloge, stockage } = this.dependances;
    const resultat = await sons.listerPublies(profil.compteId, horloge.maintenant(), tri, page);
    const elements = await avecPochettes(
      stockage,
      resultat.elements,
      (publie) => publie.son.pochetteCle,
    );
    const avecEcoute = await Promise.all(
      elements.map(async (element) => {
        const { cleEcoute } = principaleDe(element.son, await versions.listerDuSon(element.son.id));
        return {
          ...element,
          ecoute: cleEcoute === null ? null : await stockage.urlSignee(cleEcoute),
        };
      }),
    );
    return { ...resultat, elements: avecEcoute };
  }
}

/** Contrat, ligne 25 : ses projets non privés ; `aVenir` pour le compte à rebours. */
export class ListerProjetsArtiste {
  constructor(private readonly dependances: DependancesVueArtiste) {}

  async executer(
    slug: Slug,
    aVenir: boolean,
    page: Page,
  ): Promise<PageDe<{ readonly projet: Projet; readonly pochette: UrlSignee | null }>> {
    const profil = await profilPublic(this.dependances, slug);
    const { projets, horloge, stockage } = this.dependances;
    const resultat = await projets.listerPublics(
      profil.compteId,
      aVenir ? jourDe(horloge.maintenant()) : null,
      page,
    );
    const elements = await avecPochettes(
      stockage,
      resultat.elements.map((projet) => ({ projet })),
      ({ projet }) => projet.pochetteCle,
    );
    return { ...resultat, elements };
  }
}
