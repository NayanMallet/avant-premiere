import { reactive, readonly } from "vue";

import type { DeepReadonly } from "vue";

/** Ce que joue le lecteur du studio : un son de l'artiste, à une version donnée. */
export interface PisteStudio {
  readonly sonId: string;
  readonly titre: string;
  /** « Nayan · Avant l'aube · inédit ». */
  readonly sousTitre: string;
  readonly pochetteUrl: string | null;
  readonly dureeMs: number;
  readonly versions: readonly { readonly id: string; readonly libelle: string }[];
  readonly versionId: string;
  /** « Voir le projet », « Voir le son » : où mène le bouton de droite. */
  readonly lien?: { readonly vers: string; readonly libelle: string };
}

interface EtatStudio {
  piste: PisteStudio | null;
  depuisMs: number;
  /** Fin d'un extrait (le passage le plus réécouté) : la lecture s'y arrête. */
  jusquaMs: number | null;
  /** Augmente à chaque demande : le lecteur relance même la piste déjà chargée. */
  demande: number;
}

const etat = reactive<EtatStudio>({ piste: null, depuisMs: 0, jusquaMs: null, demande: 0 });

export interface LecteurStudio {
  readonly etat: DeepReadonly<EtatStudio>;
  jouer: (piste: PisteStudio, extrait?: { depuisMs?: number; jusquaMs?: number | null }) => void;
  fermer: () => void;
}

/**
 * Le lecteur du bas du studio (maquette, écrans ordinateur), partagé entre les
 * pages : une page demande une piste, le cadre du studio la joue.
 */
export function useLecteurStudio(): LecteurStudio {
  return {
    etat: readonly(etat),
    jouer(piste, extrait = {}) {
      etat.piste = piste;
      etat.depuisMs = extrait.depuisMs ?? 0;
      etat.jusquaMs = extrait.jusquaMs ?? null;
      etat.demande += 1;
    },
    fermer() {
      etat.piste = null;
    },
  };
}
