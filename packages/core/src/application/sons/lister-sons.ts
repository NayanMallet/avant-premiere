import { exigerCompte } from "../identite.js";
import { avecPochettes } from "../pochettes.js";

import { apercusDesSons } from "./apercu.js";

import type { Identite } from "../identite.js";
import type { Page, PageDe } from "../pagination.js";
import type { DepotSons, FiltresSons, ResumeSon } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";
import type { ApercuSon, DependancesApercu } from "./apercu.js";

/** Une ligne de l'écran « Sons » : pochette signée et aperçu des chiffres. */
export interface VueResumeSon extends ResumeSon {
  readonly pochette: UrlSignee | null;
  readonly apercu: ApercuSon;
}

/** Contrat, ligne 30 (écran 6) : mes sons, filtrés et paginés. Jamais ceux d'un autre. */
export class ListerSons {
  constructor(
    private readonly dependances: DependancesApercu & {
      readonly sons: DepotSons;
      readonly stockage: Pick<StockageFichiers, "urlSignee">;
    },
  ) {}

  async executer(
    identite: Identite,
    filtres: FiltresSons,
    page: Page,
  ): Promise<PageDe<VueResumeSon>> {
    const compte = exigerCompte(identite);
    const resultat = await this.dependances.sons.lister(compte.id, filtres, page);
    const [avecImages, apercus] = await Promise.all([
      avecPochettes(
        this.dependances.stockage,
        resultat.elements,
        (resume) => resume.son.pochetteCle,
      ),
      apercusDesSons(
        this.dependances,
        resultat.elements.map((resume) => resume.son),
      ),
    ]);
    const elements = avecImages.map((resume) => {
      const apercu = apercus.get(resume.son.id);
      // Invariant : un aperçu par son de la page.
      if (apercu === undefined) throw new Error("Aperçu manquant");
      return { ...resume, apercu };
    });
    return { ...resultat, elements };
  }
}
