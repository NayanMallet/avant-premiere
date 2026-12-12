<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { utiliserClientApi } from "@/shared/api/client";
import { useFormeOnde } from "@/shared/api/forme-onde";
import { appeler, ProblemeApi } from "@/shared/api/probleme";
import { useLecteurStudio } from "@/shared/lecture/studio";
import { barresDepuisFormeOnde } from "@/shared/lib/forme-onde";
import { formaterPosition, positionParlee } from "@/shared/lib/temps";
import Pochette from "@/shared/ui/Pochette.vue";

/**
 * Le lecteur du bas du studio : l'artiste écoute ses versions (URL signée de
 * la ligne 39, réservée au propriétaire), passe d'un mix à l'autre au même
 * moment, et peut n'écouter qu'un extrait (le pic de l'écran 3).
 */
const lecteur = useLecteurStudio();
const client = utiliserClientApi();

const audio = ref<HTMLAudioElement | null>(null);
const enLecture = ref(false);
const positionMs = ref(0);
const erreur = ref<string>();
const versionId = ref("");
/** Une seule nouvelle URL par chargement : au-delà, l'erreur est réelle. */
let renouvelee = false;

const piste = computed(() => lecteur.etat.piste);
const dureeMs = computed(() => piste.value?.dureeMs ?? 0);
const MS = 1000;
const SAUT_MS = 10_000;
const BARRES = 56;

const formeOnde = useFormeOnde(() => versionId.value);
const hauteurs = computed(() => {
  const forme = formeOnde.data.value;
  return (
    (forme ? barresDepuisFormeOnde(forme, BARRES) : null) ??
    Array.from({ length: BARRES }, () => 40)
  );
});
const avancement = computed(() => (dureeMs.value === 0 ? 0 : positionMs.value / dureeMs.value));

async function urlDe(id: string): Promise<string> {
  const version = await appeler(client.GET("/versions/{id}", { params: { path: { id } } }));
  if (version.ecouteUrl === null)
    throw new Error("Cette version n’est pas encore prête à l’écoute.");
  return version.ecouteUrl;
}

async function charger(depuisMs: number, jouer: boolean): Promise<void> {
  const element = audio.value;
  if (element === null || versionId.value === "") return;
  erreur.value = undefined;
  try {
    element.src = await urlDe(versionId.value);
    element.currentTime = depuisMs / MS;
    positionMs.value = depuisMs;
    if (jouer) await element.play();
  } catch (probleme) {
    if (probleme instanceof DOMException && probleme.name === "AbortError") return;
    erreur.value =
      probleme instanceof ProblemeApi || probleme instanceof Error
        ? probleme.message
        : "La lecture n’a pas pu démarrer.";
  }
}

watch(
  () => lecteur.etat.demande,
  () => {
    const choisie = piste.value;
    if (choisie === null) return;
    renouvelee = false;
    versionId.value = choisie.versionId;
    void charger(lecteur.etat.depuisMs, true);
  },
  // Après le rendu : l'élément audio n'existe qu'une fois le lecteur affiché.
  { flush: "post" },
);

function basculer(): void {
  const element = audio.value;
  if (element === null) return;
  if (element.paused) void element.play();
  else element.pause();
}

function chercher(ms: number): void {
  const cible = Math.min(dureeMs.value, Math.max(0, ms));
  positionMs.value = cible;
  if (audio.value !== null) audio.value.currentTime = cible / MS;
}

function changerVersion(evenement: Event): void {
  versionId.value = (evenement.target as HTMLSelectElement).value;
  renouvelee = false;
  void charger(positionMs.value, enLecture.value);
}

function surTemps(): void {
  const element = audio.value;
  if (element === null) return;
  positionMs.value = Math.round(element.currentTime * MS);
  const fin = lecteur.etat.jusquaMs;
  if (fin !== null && positionMs.value >= fin && !element.paused) element.pause();
}

/** L'URL signée vit 5 minutes : après une longue pause, on en redemande une. */
function surErreur(): void {
  if (renouvelee || piste.value === null) return;
  renouvelee = true;
  void charger(positionMs.value, enLecture.value);
}

function surClavier(evenement: KeyboardEvent): void {
  if (evenement.key !== " ") return;
  evenement.preventDefault();
  basculer();
}

onBeforeUnmount(() => {
  audio.value?.pause();
});
</script>

<template>
  <section
    v-if="piste"
    aria-label="Lecteur"
    class="sticky bottom-0 z-10 flex w-full flex-wrap items-center gap-x-7 gap-y-3 border-t border-border bg-[linear-gradient(90deg,var(--primary-soft)_0%,transparent_46%)] px-6 py-3 backdrop-blur-xl"
  >
    <!-- Un son inédit n'a pas de paroles synchronisées à sous-titrer (comme l'écran 1). -->
    <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -->
    <audio
      ref="audio"
      preload="none"
      @play="enLecture = true"
      @pause="enLecture = false"
      @ended="enLecture = false"
      @timeupdate="surTemps"
      @error="surErreur"
    />
    <div class="flex min-w-0 flex-[1_1_240px] items-center gap-3">
      <Pochette
        :graine="piste.sonId"
        :url="piste.pochetteUrl"
        class="size-[52px] shrink-0 rounded-[10px]"
      />
      <div class="min-w-0">
        <p class="m-0 truncate font-display text-[15px] leading-5 font-bold tracking-tight">
          {{ piste.titre }}
        </p>
        <p class="m-0 mt-0.5 truncate text-[13px] leading-[18px] text-muted-foreground">
          {{ piste.sousTitre }}
        </p>
      </div>
    </div>

    <div class="flex min-w-0 flex-[3_1_520px] items-center gap-3">
      <button
        type="button"
        aria-label="Reculer de 10 secondes"
        class="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
        @click="chercher(positionMs - SAUT_MS)"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      </button>
      <button
        type="button"
        :aria-label="enLecture ? 'Pause' : 'Lecture'"
        class="flex size-12 shrink-0 items-center justify-center rounded-full bg-inverse text-inverse-foreground"
        @click="basculer"
      >
        <svg
          v-if="enLecture"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <rect x="6" y="5" width="4.2" height="14" rx="1.3" />
          <rect x="13.8" y="5" width="4.2" height="14" rx="1.3" />
        </svg>
        <svg
          v-else
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            d="M8.5 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L10 4.74a1 1 0 0 0-1.5.86z"
          />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Avancer de 10 secondes"
        class="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-muted"
        @click="chercher(positionMs + SAUT_MS)"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
        </svg>
      </button>
      <span
        class="w-9 shrink-0 text-right text-[13px] font-semibold text-muted-foreground tabular-nums"
      >
        {{ formaterPosition(positionMs) }}
      </span>
      <div class="relative h-10 min-w-[120px] flex-auto">
        <div class="absolute inset-0 flex items-center gap-[2px]" aria-hidden="true">
          <span
            v-for="(hauteur, index) in hauteurs"
            :key="index"
            class="min-w-0 flex-1 rounded-[1.5px]"
            :class="(index + 0.5) / BARRES <= avancement ? 'bg-primary' : 'bg-muted-foreground/45'"
            :style="{ height: `${String(hauteur)}%` }"
          />
        </div>
        <span
          aria-hidden="true"
          class="absolute -inset-y-[3px] -ml-px w-0.5 rounded-sm bg-inverse"
          :style="{ left: `${String(avancement * 100)}%` }"
        />
        <input
          type="range"
          min="0"
          :max="Math.round(dureeMs / MS)"
          step="1"
          :value="Math.round(positionMs / MS)"
          :aria-label="`Position dans ${piste.titre}`"
          :aria-valuetext="positionParlee(positionMs)"
          class="absolute inset-0 size-full cursor-pointer opacity-0"
          @input="chercher(Number(($event.target as HTMLInputElement).value) * MS)"
          @keydown="surClavier"
        />
      </div>
      <span class="w-9 shrink-0 text-[13px] font-semibold text-muted-foreground tabular-nums">
        {{ formaterPosition(dureeMs) }}
      </span>
    </div>

    <div class="flex flex-[1_1_220px] items-center justify-end gap-2.5">
      <template v-if="piste.versions.length > 1">
        <label for="version-studio" class="text-xs font-semibold text-muted-foreground"
          >Version</label
        >
        <span class="relative inline-flex">
          <select
            id="version-studio"
            :value="versionId"
            class="h-11 appearance-none rounded-[22px] border border-primary/40 bg-primary-soft pr-8 pl-3.5 text-[13px] font-bold text-foreground"
            @change="changerVersion"
          >
            <option v-for="version in piste.versions" :key="version.id" :value="version.id">
              {{ version.libelle }}
            </option>
          </select>
          <svg
            class="pointer-events-none absolute top-4 right-3 text-foreground-2"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.8"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </template>
      <RouterLink
        v-if="piste.lien"
        :to="piste.lien.vers"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-[22px] bg-muted px-3.5 text-[13px] font-bold whitespace-nowrap text-foreground no-underline hover:bg-muted-2"
      >
        {{ piste.lien.libelle }}
      </RouterLink>
      <button
        type="button"
        aria-label="Fermer le lecteur"
        class="flex size-11 items-center justify-center rounded-full text-foreground-2 hover:bg-muted"
        @click="lecteur.fermer()"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
    <p v-if="erreur" role="alert" class="m-0 w-full text-sm text-primary-text">{{ erreur }}</p>
  </section>
</template>
