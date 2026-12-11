import { RessourceIntrouvable } from "../../domain/erreurs.js";

import type { ProfilArtiste } from "../../domain/artistes/artiste.js";
import type { IdProjet } from "../../domain/valeurs/identifiants.js";
import type { Slug } from "../../domain/valeurs/slug.js";
import type { DepotArtistes, DepotComptes, DepotProjets } from "../ports/depots.js";
import type { Horloge, StockageFichiers, UrlSignee } from "../ports/services.js";

export interface ProchaineSortie {
  readonly projetId: IdProjet;
  readonly titre: string;
  /** AAAA-MM-JJ. */
  readonly sortieLe: string;
  readonly pochetteUrl: string | null;
}

/** Ce qu'un lien de partage ouvre, vu depuis la page de son artiste (écart M7g). */
export interface PartageAvecToi {
  readonly cible: "son" | "projet";
  readonly titre: string;
  readonly pochette: UrlSignee | null;
  readonly partageLe: Date;
  readonly expireLe: Date | null;
}

/** La page d'un artiste (écran 11) : son profil, ses images signées, sa prochaine sortie. */
export interface VueArtiste {
  readonly profil: ProfilArtiste;
  readonly photoUrl: string | null;
  readonly banniereUrl: string | null;
  readonly prochaineSortie: ProchaineSortie | null;
  /** Seulement quand la page est lue avec un jeton (ligne 23, ?jeton=). */
  readonly partageAvecToi?: PartageAvecToi | null;
}

export interface DependancesVueArtiste {
  readonly comptes: DepotComptes;
  readonly artistes: DepotArtistes;
  readonly projets: DepotProjets;
  readonly stockage: StockageFichiers;
  readonly horloge: Horloge;
}

/** Le jour, au format des dates de sortie (AAAA-MM-JJ, UTC). */
export function jourDe(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Le profil derrière une adresse de page. Un artiste qui a demandé la
 * suppression de son compte n'a plus de page (R17) : 404, comme une adresse inconnue.
 */
export async function profilPublic(
  dependances: Pick<DependancesVueArtiste, "artistes" | "comptes">,
  slug: Slug,
): Promise<ProfilArtiste> {
  const profil = await dependances.artistes.trouverParSlug(slug);
  if (profil === null) throw new RessourceIntrouvable();
  const compte = await dependances.comptes.trouverParId(profil.compteId);
  // Pas de compte, ou suppression demandée : la page n'existe plus.
  if (compte?.suppressionPrevueLe !== null) throw new RessourceIntrouvable();
  return profil;
}

export async function presenterArtiste(
  dependances: DependancesVueArtiste,
  profil: ProfilArtiste,
): Promise<VueArtiste> {
  const { projets, stockage, horloge } = dependances;
  const signer = async (cle: string | null) =>
    cle === null ? null : (await stockage.urlSignee(cle)).url;
  const [photoUrl, banniereUrl, aVenir] = await Promise.all([
    signer(profil.photoCle),
    signer(profil.banniereCle),
    projets.listerPublics(profil.compteId, jourDe(horloge.maintenant()), { page: 1, limit: 1 }),
  ]);
  const prochain = aVenir.elements[0];
  const sortieLe = prochain?.sortiePrevueLe ?? null;
  const prochaineSortie =
    prochain === undefined || sortieLe === null
      ? null
      : {
          projetId: prochain.id,
          titre: prochain.titre,
          sortieLe,
          pochetteUrl: await signer(prochain.pochetteCle),
        };
  return { profil, photoUrl, banniereUrl, prochaineSortie };
}
