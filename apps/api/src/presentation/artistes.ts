import type { CorpsReponse } from "../contrat/types.js";
import type {
  PartageAvecToi,
  Projet,
  SonPublie,
  UrlSignee,
  VueArtiste,
} from "@avant-premiere/core";

type AvecPochette<T> = T & { readonly pochette: UrlSignee | null };

/** Ligne 23 : le profil public, ses images signées et le lien vers ses sons. */
export function presenterArtiste(vue: VueArtiste): CorpsReponse<"lireArtiste", 200> {
  const { profil } = vue;
  return {
    slug: profil.slug,
    nomScene: profil.nomScene,
    ville: profil.ville,
    genres: [...profil.genres],
    bio: profil.bio,
    photoUrl: vue.photoUrl,
    banniereUrl: vue.banniereUrl,
    liens: profil.liens.map((lien) => ({ ...lien })),
    prochaineSortie: vue.prochaineSortie,
    ...(vue.partageAvecToi === undefined
      ? {}
      : { partageAvecToi: presenterPartageAvecToi(vue.partageAvecToi) }),
    liensHypermedia: {
      sons: { href: `/v1/artistes/${profil.slug}/sons` },
      projets: { href: `/v1/artistes/${profil.slug}/projets` },
    },
  };
}

function presenterPartageAvecToi(
  partage: PartageAvecToi | null,
): NonNullable<CorpsReponse<"lireArtiste", 200>["partageAvecToi"]> | null {
  if (partage === null) return null;
  return {
    cible: partage.cible,
    titre: partage.titre,
    pochetteUrl: partage.pochette?.url ?? null,
    partageLe: partage.partageLe.toISOString(),
    expireLe: partage.expireLe?.toISOString() ?? null,
  };
}

export function presenterSonPublic(
  publie: AvecPochette<SonPublie> & { readonly ecoute: UrlSignee | null },
): CorpsReponse<"listerSonsArtiste", 200>["elements"][number] {
  return {
    pochetteUrl: publie.pochette?.url ?? null,
    ecouteUrl: publie.ecoute?.url ?? null,
    id: publie.son.id,
    titre: publie.son.titre,
    dureeMs: publie.dureeMs,
    publieLe: publie.publieLe.toISOString(),
  };
}

export function presenterProjetPublic({
  projet,
  pochette,
}: AvecPochette<{ readonly projet: Projet }>): CorpsReponse<
  "listerProjetsArtiste",
  200
>["elements"][number] {
  return {
    pochetteUrl: pochette?.url ?? null,
    id: projet.id,
    type: projet.type,
    titre: projet.titre,
    sortiePrevueLe: projet.sortiePrevueLe,
  };
}
