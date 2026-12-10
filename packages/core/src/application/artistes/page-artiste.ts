import { jourDe, presenterArtiste, profilPublic } from "./vues.js";

import type { Projet } from "../../domain/projets/projet.js";
import type { Slug } from "../../domain/valeurs/slug.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotSons, SonPublie, TriSonsPublics } from "../ports/depots.js";
import type { DependancesVueArtiste, VueArtiste } from "./vues.js";

/**
 * Contrat, ligne 23 (écran 11) : la page publique d'un artiste, ouverte à
 * tous. Le paramètre `jeton` (« voir comme un invité ») ne change rien en V1 :
 * la page ne montre que ce qui est public (écart M6i).
 */
export class LireArtiste {
  constructor(private readonly dependances: DependancesVueArtiste) {}

  async executer(slug: Slug): Promise<VueArtiste> {
    return presenterArtiste(this.dependances, await profilPublic(this.dependances, slug));
  }
}

/** Contrat, ligne 24 : ses sons publiés (publics, ou programmés et arrivés à date). */
export class ListerSonsArtiste {
  constructor(private readonly dependances: DependancesVueArtiste & { readonly sons: DepotSons }) {}

  async executer(slug: Slug, tri: TriSonsPublics, page: Page): Promise<PageDe<SonPublie>> {
    const profil = await profilPublic(this.dependances, slug);
    const { sons, horloge } = this.dependances;
    return sons.listerPublies(profil.compteId, horloge.maintenant(), tri, page);
  }
}

/** Contrat, ligne 25 : ses projets non privés ; `aVenir` pour le compte à rebours. */
export class ListerProjetsArtiste {
  constructor(private readonly dependances: DependancesVueArtiste) {}

  async executer(slug: Slug, aVenir: boolean, page: Page): Promise<PageDe<Projet>> {
    const profil = await profilPublic(this.dependances, slug);
    const { projets, horloge } = this.dependances;
    return projets.listerPublics(
      profil.compteId,
      aVenir ? jourDe(horloge.maintenant()) : null,
      page,
    );
  }
}
