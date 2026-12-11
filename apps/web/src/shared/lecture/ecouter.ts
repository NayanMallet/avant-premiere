import { utiliserClientApi } from "@/shared/api/client";
import { appeler } from "@/shared/api/probleme";
import { useLecteurStudio } from "@/shared/lecture/studio";

/**
 * Le bouton ▶ des cartes de l'écran 6 : lit le son (ligne 31) pour ses
 * versions, puis le confie au lecteur du bas du studio.
 */
export function useEcouterDansLeStudio(): (
  sonId: string,
  contexte?: { readonly projet?: string | undefined; readonly depuisMs?: number },
) => Promise<void> {
  const client = utiliserClientApi();
  const lecteur = useLecteurStudio();
  return async (sonId, contexte = {}) => {
    const son = await appeler(client.GET("/sons/{id}", { params: { path: { id: sonId } } }));
    const etat = son.visibilite === "publique" ? "public" : "inédit";
    lecteur.jouer(
      {
        sonId: son.id,
        titre: son.titre,
        sousTitre: [son.artiste.nomScene, contexte.projet, etat]
          .filter((partie) => partie !== undefined)
          .join(" · "),
        pochetteUrl: son.pochetteUrl ?? null,
        dureeMs: son.dureeMs ?? 0,
        versions: son.versions,
        versionId: son.versionPrincipaleId,
        lien: { vers: `/sons/${son.id}/statistiques`, libelle: "Statistiques" },
      },
      contexte.depuisMs === undefined ? {} : { depuisMs: contexte.depuisMs },
    );
  };
}
