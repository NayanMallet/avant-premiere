<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";

import { useLecteur } from "../lecteur";

import FrisePlayer from "./FrisePlayer.vue";

import type { CibleSon, PartageOuvert, PorteeLecteur } from "../types";

/**
 * Écran 1, partie lecteur : écouter, changer de version au même moment du
 * son. Les avis (jalon M4) viennent d'une autre fonctionnalité, par le slot
 * « avis », qui reçoit le moment écouté et de quoi y ramener le lecteur.
 */
const props = withDefaults(
  defineProps<{
    jeton: string;
    partage: PartageOuvert;
    son: CibleSon;
    /** Dans un projet partagé (écran 5), le titre du son passe sous celui du projet. */
    niveauTitre?: "h1" | "h2";
    /** Lancer la lecture dès l'affichage : choisi dans la liste d'un projet, ou enchaîné. */
    demarrer?: boolean;
    /** Le pied de page dit d'où vient le lien ; un projet partagé l'affiche déjà. */
    piedDePage?: boolean;
  }>(),
  { niveauTitre: "h1", demarrer: false, piedDePage: true },
);
const emit = defineEmits<{ indisponible: [slug: string]; termine: [] }>();
defineSlots<{ avis?: (portee: PorteeLecteur) => unknown }>();

const audio = ref<HTMLAudioElement | null>(null);
const lecteur = useLecteur({ jeton: props.jeton, son: props.son, audio });
const { versionId, positionMs, enLecture, chargement, erreur, indisponible, ecoute } = lecteur.etat;

onMounted(() => {
  if (props.demarrer) void lecteur.basculer();
});

watch(indisponible, (slug) => {
  if (slug !== undefined) emit("indisponible", slug);
});

const expiration = computed(() =>
  props.partage.expireLe === null
    ? "sans date d’expiration"
    : `expire le ${new Date(props.partage.expireLe).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
      })}`,
);

/** Les boutons ±10 s de la maquette. */
const SAUT_MS = 10_000;

function sauter(delta: number): void {
  lecteur.chercher(Math.min(props.son.dureeMs, Math.max(0, positionMs.value + delta)));
}

function choisirVersion(evenement: Event): void {
  void lecteur.changerVersion((evenement.target as HTMLSelectElement).value);
}

const portee = computed<PorteeLecteur>(() => ({
  positionMs: positionMs.value,
  versionId: versionId.value,
  chercher: (ms) => {
    lecteur.chercher(ms);
  },
  changerVersion: (id) => {
    void lecteur.changerVersion(id);
  },
}));
</script>

<template>
  <article class="flex flex-col gap-4" aria-labelledby="titre-ecoute">
    <div class="flex justify-center">
      <div
        class="relative size-60 overflow-hidden rounded-[20px] shadow-[0_34px_60px_-24px_rgba(255,150,70,0.55)]"
        :style="{
          background:
            'radial-gradient(circle at 68% 30%, #FFD493 0 12%, rgba(255,212,147,0) 12.6%), radial-gradient(130% 55% at 60% 100%, rgba(240,150,80,0.9) 0%, rgba(240,150,80,0) 62%), linear-gradient(172deg, #11143A 0%, #2B2364 46%, #66387A 70%, #D9824F 100%)',
        }"
      >
        <span
          aria-hidden="true"
          class="absolute top-[63%] right-0 left-0 h-0.5 bg-[rgba(255,220,170,0.55)]"
        />
        <span
          class="absolute top-2.5 left-2.5 inline-flex h-[26px] items-center rounded-[13px] bg-[rgba(11,11,16,0.62)] px-2.5 text-xs font-bold text-[#FFD9A8] backdrop-blur-[10px]"
        >
          Inédit · privé
        </span>
      </div>
    </div>

    <header>
      <component
        :is="niveauTitre"
        id="titre-ecoute"
        class="m-0 text-[27px] leading-[31px] font-extrabold tracking-[-0.03em]"
      >
        {{ son.titre }}
      </component>
      <p class="mt-1 mb-0 text-[17px] leading-[22px] font-medium text-muted-foreground">
        {{ partage.artiste.nomScene }}
      </p>
      <template v-if="son.versions.length > 1">
        <div class="mt-3 flex items-center gap-2.5">
          <label
            for="version-ecoute"
            class="shrink-0 text-[13px] font-semibold text-muted-foreground"
          >
            Version
          </label>
          <div class="relative min-w-0 flex-auto">
            <select
              id="version-ecoute"
              :value="versionId"
              aria-describedby="version-ecoute-aide"
              class="h-11 w-full appearance-none rounded-[22px] border border-primary/40 bg-primary-soft pr-10 pl-3.5 text-[15px] font-bold text-foreground"
              @change="choisirVersion"
            >
              <option v-for="version in son.versions" :key="version.id" :value="version.id">
                {{ version.libelle }}
              </option>
            </select>
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-primary-text"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </div>
        <p id="version-ecoute-aide" class="mt-1.5 mb-0 text-xs text-muted-foreground">
          Change de version en pleine écoute : tu restes au même moment du son.
        </p>
      </template>
    </header>

    <section aria-label="Lecteur" class="flex flex-col">
      <FrisePlayer
        :version-id="versionId"
        :identifie="ecoute !== undefined"
        :position-ms="positionMs"
        :duree-ms="son.dureeMs"
        @chercher="lecteur.chercher($event)"
      />
      <p
        v-if="partage.aveugle"
        class="mt-2 mb-0 flex items-start gap-2 text-[13px] leading-[18px] text-foreground-2"
      >
        Donne ton avis d’abord, tu verras celui des autres ensuite.
      </p>
      <div class="mt-3 flex items-center justify-center gap-9">
        <button
          type="button"
          aria-label="Reculer de 10 secondes"
          class="flex size-14 items-center justify-center rounded-[28px] text-foreground hover:bg-muted"
          @click="sauter(-SAUT_MS)"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
        <button
          type="button"
          :disabled="chargement"
          :aria-label="enLecture ? 'Pause' : 'Écouter'"
          class="flex size-[72px] items-center justify-center rounded-[36px] bg-inverse text-inverse-foreground shadow-[0_12px_34px_rgba(255,170,90,0.30)] disabled:opacity-60"
          @click="lecteur.basculer()"
        >
          <svg
            v-if="enLecture"
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
            <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
          </svg>
          <svg
            v-else
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              d="M7.5 4.8v14.4a1 1 0 0 0 1.5.86l11.6-7.2a1 1 0 0 0 0-1.72L9 3.94a1 1 0 0 0-1.5.86z"
            />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Avancer de 10 secondes"
          class="flex size-14 items-center justify-center rounded-[28px] text-foreground hover:bg-muted"
          @click="sauter(SAUT_MS)"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
        </button>
      </div>
      <p
        v-if="chargement"
        role="status"
        class="mt-2 mb-0 text-center text-sm text-muted-foreground"
      >
        Chargement du son…
      </p>
      <p v-if="erreur" role="alert" class="mt-2 mb-0 text-center text-sm text-primary-text">
        {{ erreur }}
      </p>
      <!-- Pas de contrôles natifs : le lecteur ci-dessus les remplace, au clavier aussi.
           Un son inédit n'a pas de paroles synchronisées à sous-titrer (M6 : paroles du son). -->
      <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -->
      <audio ref="audio" preload="none" @ended="emit('termine')" />
    </section>

    <slot name="avis" v-bind="portee" />

    <footer v-if="piedDePage" class="mt-4 text-center text-xs text-muted-foreground">
      Lien de partage de {{ partage.artiste.nomScene }} · {{ expiration }} · sans compte
    </footer>
  </article>
</template>
