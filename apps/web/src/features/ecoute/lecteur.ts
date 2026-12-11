import { onBeforeUnmount, ref, shallowRef, watch } from "vue";

import { utiliserClientApi } from "@/shared/api/client";
import { appeler, ProblemeApi } from "@/shared/api/probleme";

import { FileSegments } from "./segments";
import { SuiviPassages } from "./suivi";

import type { CibleSon, Ecoute, Reprise } from "./types";
import type { ClientApi } from "@/shared/api/client";
import type { Ref, ShallowRef } from "vue";

/** Un lot de passages toutes les dix secondes environ (ligne 64). */
const INTERVALLE_SEGMENTS_MS = 10_000;
const MS_PAR_SECONDE = 1000;

export interface OptionsLecteur {
  readonly jeton: string;
  readonly son: CibleSon;
  readonly audio: Ref<HTMLAudioElement | null>;
  /** Là où la dernière écoute s'est arrêtée (écran 16, « Reprendre »). */
  readonly reprise?: Reprise | undefined;
}

/** L'état du lecteur, lu par l'écran. */
export interface EtatLecteur {
  readonly versionId: Ref<string>;
  readonly positionMs: Ref<number>;
  readonly enLecture: Ref<boolean>;
  readonly chargement: Ref<boolean>;
  readonly erreur: Ref<string | undefined>;
  /** Le slug d'un 410 survenu en pleine écoute : la page bascule vers l'écran 13. */
  readonly indisponible: Ref<string | undefined>;
  readonly ecoute: ShallowRef<Ecoute | undefined>;
}

/**
 * Le lecteur d'un proche (écran 1) : ouvre l'écoute au premier « Écouter »
 * (en devenant invité s'il le faut), bascule de version au même moment du son,
 * envoie les passages joués et renouvelle l'URL signée quand elle a expiré.
 */
export class Lecteur {
  readonly etat: EtatLecteur;
  private readonly suivi = new SuiviPassages();
  private readonly segments: FileSegments;
  private minuterie: ReturnType<typeof setInterval> | undefined;
  private urlRenouvelee = false;

  constructor(
    private readonly client: ClientApi,
    private readonly options: OptionsLecteur,
  ) {
    const { son, reprise } = options;
    // Une version retirée depuis : on repart de la principale, au début.
    const repriseValide = son.versions.some(({ id }) => id === reprise?.versionId)
      ? reprise
      : undefined;
    this.etat = {
      versionId: ref(repriseValide?.versionId ?? son.versions[0]?.id ?? ""),
      positionMs: ref(Math.min(repriseValide?.positionMs ?? 0, son.dureeMs)),
      enLecture: ref(false),
      chargement: ref(false),
      erreur: ref<string>(),
      indisponible: ref<string>(),
      ecoute: shallowRef<Ecoute>(),
    };
    this.segments = new FileSegments(async (segment) => {
      const id = this.etat.ecoute.value?.id ?? "";
      await appeler(
        client.PUT("/ecoutes/{id}/segments/{numero}", {
          params: { path: { id, numero: segment.numero } },
          body: {
            versionId: segment.versionId,
            passages: [...segment.passages],
            positionMs: segment.positionMs,
          },
        }),
      );
    });
  }

  private get element(): HTMLAudioElement | null {
    return this.options.audio.value;
  }

  /** La position du lecteur, bornée à la durée du son (R14). */
  private position(): number {
    const brute = Math.round((this.element?.currentTime ?? 0) * MS_PAR_SECONDE);
    return Math.min(Math.max(brute, 0), this.options.son.dureeMs);
  }

  private signaler(probleme: unknown, repli: string): void {
    // Un play() interrompu par un nouveau chargement (changement de version
    // juste après « Écouter ») n'est pas une panne : la nouvelle source joue.
    if (probleme instanceof DOMException && probleme.name === "AbortError") return;
    if (probleme instanceof ProblemeApi && probleme.statut === 410) {
      this.etat.indisponible.value = probleme.slug;
      return;
    }
    this.etat.erreur.value = probleme instanceof ProblemeApi ? probleme.message : repli;
  }

  private async ouvrirEcoute(): Promise<Ecoute> {
    const { son, jeton } = this.options;
    const ouvrir = () =>
      appeler(
        this.client.POST("/ecoutes", {
          body: { sonId: son.id, versionId: this.etat.versionId.value, jetonPartage: jeton },
        }),
      );
    try {
      return await ouvrir();
    } catch (probleme) {
      // Ni session ni jeton d'invité : on devient invité de ce partage, puis on réessaie.
      if (!(probleme instanceof ProblemeApi) || probleme.statut !== 401) throw probleme;
      await appeler(this.client.POST("/invites", { body: { jetonPartage: jeton } }));
      return ouvrir();
    }
  }

  /** Coupe les passages joués et les met dans la file, avec la version en cours. */
  envoyerLot(): void {
    if (this.etat.ecoute.value === undefined) return;
    const positionMs = this.position();
    const passages = this.suivi.couper(positionMs);
    if (passages.length === 0) return;
    this.segments.ajouter({ versionId: this.etat.versionId.value, passages, positionMs });
  }

  /** Charge une URL de lecture et reprend à la position donnée. */
  private async charger(url: string, depuisMs: number, reprendre: boolean): Promise<void> {
    const element = this.element;
    if (element === null) return;
    element.src = url;
    element.currentTime = depuisMs / MS_PAR_SECONDE;
    if (reprendre) await element.play();
  }

  async basculer(): Promise<void> {
    const element = this.element;
    if (element === null) return;
    if (this.etat.enLecture.value) {
      element.pause();
      return;
    }
    this.etat.erreur.value = undefined;
    try {
      if (this.etat.ecoute.value === undefined) {
        this.etat.chargement.value = true;
        const ouverte = await this.ouvrirEcoute();
        this.etat.ecoute.value = ouverte;
        this.segments.reprendreA(ouverte.segmentSuivant ?? 1);
        await this.charger(ouverte.flux.url, this.etat.positionMs.value, true);
      } else {
        await element.play();
      }
    } catch (probleme) {
      this.signaler(probleme, "La lecture n’a pas pu démarrer. Réessaie.");
    } finally {
      this.etat.chargement.value = false;
    }
  }

  chercher(ms: number): void {
    const cible = Math.min(Math.max(ms, 0), this.options.son.dureeMs);
    this.etat.positionMs.value = cible;
    const element = this.element;
    if (element === null || this.etat.ecoute.value === undefined) return;
    if (this.suivi.enCours) this.suivi.arreter(this.position());
    element.currentTime = cible / MS_PAR_SECONDE;
    if (this.etat.enLecture.value) this.suivi.demarrer(cible);
  }

  async changerVersion(nouvelle: string): Promise<void> {
    const { ecoute, versionId, enLecture } = this.etat;
    const actuelle = ecoute.value;
    if (nouvelle === versionId.value) return;
    if (actuelle === undefined) {
      versionId.value = nouvelle;
      return;
    }
    const reprendre = enLecture.value;
    const position = this.position();
    // Les passages joués partent avec l'ancienne version, avant la bascule.
    if (this.suivi.enCours) this.suivi.arreter(position);
    this.element?.pause();
    this.envoyerLot();
    try {
      const changee = await appeler(
        this.client.PATCH("/ecoutes/{id}", {
          params: { path: { id: actuelle.id } },
          body: { versionId: nouvelle, positionMs: position },
        }),
      );
      ecoute.value = changee;
      versionId.value = nouvelle;
      await this.charger(changee.flux.url, position, reprendre);
    } catch (probleme) {
      this.signaler(probleme, "Le changement de version a échoué. Réessaie.");
    }
  }

  /** L'URL signée vit 5 minutes : après une longue pause, on en demande une autre (ligne 62). */
  private async renouveler(): Promise<void> {
    const actuelle = this.etat.ecoute.value;
    if (actuelle === undefined || this.urlRenouvelee) return;
    this.urlRenouvelee = true;
    try {
      const relue = await appeler(
        this.client.GET("/ecoutes/{id}", { params: { path: { id: actuelle.id } } }),
      );
      this.etat.ecoute.value = relue;
      await this.charger(relue.flux.url, this.etat.positionMs.value, true);
    } catch (probleme) {
      this.signaler(probleme, "La lecture s’est interrompue. Réessaie.");
    }
  }

  private surLecture(): void {
    this.etat.enLecture.value = true;
    this.urlRenouvelee = false;
    this.suivi.demarrer(this.position());
    this.arreterMinuterie();
    this.minuterie = setInterval(() => {
      this.envoyerLot();
    }, INTERVALLE_SEGMENTS_MS);
  }

  private surPause(): void {
    this.etat.enLecture.value = false;
    this.suivi.arreter(this.position());
    this.arreterMinuterie();
    this.envoyerLot();
  }

  private arreterMinuterie(): void {
    if (this.minuterie !== undefined) clearInterval(this.minuterie);
    this.minuterie = undefined;
  }

  /** Écoute les événements de l'élément audio ; renvoie de quoi les débrancher. */
  brancher(element: HTMLAudioElement): () => void {
    const evenements: Record<string, () => void> = {
      play: () => {
        this.surLecture();
      },
      pause: () => {
        this.surPause();
      },
      timeupdate: () => {
        this.etat.positionMs.value = this.position();
      },
      error: () => {
        void this.renouveler();
      },
    };
    for (const [nom, gestionnaire] of Object.entries(evenements)) {
      element.addEventListener(nom, gestionnaire);
    }
    return () => {
      for (const [nom, gestionnaire] of Object.entries(evenements)) {
        element.removeEventListener(nom, gestionnaire);
      }
    };
  }

  /** En quittant la page : ce qui a été joué part quand même. */
  fermer(): void {
    this.arreterMinuterie();
    if (this.suivi.enCours) this.suivi.arreter(this.position());
    this.envoyerLot();
  }
}

/** Le lecteur, branché sur l'élément audio de l'écran et sur le cycle de vie du composant. */
export function useLecteur(options: OptionsLecteur): Lecteur {
  const lecteur = new Lecteur(utiliserClientApi(), options);
  let debrancher: (() => void) | undefined;
  watch(
    options.audio,
    (element) => {
      debrancher?.();
      debrancher = element === null ? undefined : lecteur.brancher(element);
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    lecteur.fermer();
    debrancher?.();
  });
  return lecteur;
}
