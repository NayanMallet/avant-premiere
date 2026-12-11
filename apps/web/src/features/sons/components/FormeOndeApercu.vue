<script setup lang="ts">
import { computed } from "vue";

import { useFormeOndeParUrl } from "@/shared/api/forme-onde";
import { barresDepuisFormeOnde } from "@/shared/lib/forme-onde";
import { formaterPosition } from "@/shared/lib/temps";

import { barresDuPic } from "../bibliotheque";

import type { SonResume } from "../types";

/** Écran 6 : la forme d'onde de la version principale, le pic en orange. */
const props = defineProps<{ son: SonResume }>();

const BARRES = 72;
const forme = useFormeOndeParUrl(
  () => props.son.id,
  () => props.son.apercu.formeOndeUrl,
);
const hauteurs = computed(() => {
  const donnees = forme.data.value;
  return (
    (donnees ? barresDepuisFormeOnde(donnees, BARRES) : null) ??
    Array.from({ length: BARRES }, (_, index) => 40 + ((index * 37) % 45))
  );
});
const pic = computed(() => barresDuPic(BARRES, props.son.dureeMs, props.son.apercu.pic));
const resumePic = computed(() => {
  const passage = props.son.apercu.pic;
  if (passage === null) return "Pas encore de pic d'écoute.";
  return `Passage le plus écouté : de ${formaterPosition(passage.debutMs)} à ${formaterPosition(passage.finMs)}.`;
});

function dansLePic(index: number): boolean {
  return pic.value !== null && index >= pic.value.debut && index <= pic.value.fin;
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <p class="sr-only">{{ resumePic }}</p>
    <div class="relative pt-4" aria-hidden="true">
      <span
        v-if="pic !== null"
        class="absolute top-0 -translate-x-1/2 text-[10px] leading-3 font-extrabold text-primary-text"
        :style="{ left: `${((pic.debut + pic.fin + 1) / 2 / BARRES) * 100}%` }"
        >Pic</span
      >
      <div class="flex h-12 items-center gap-[3px]">
        <span
          v-for="(hauteur, index) in hauteurs"
          :key="index"
          class="min-w-0 flex-1 rounded-[2px]"
          :class="dansLePic(index) ? 'bg-chaleur-2' : 'bg-chaleur-0'"
          :style="{ height: `${hauteur}%` }"
        />
      </div>
    </div>
    <p
      class="m-0 self-end text-[11px] leading-3 font-bold text-muted-foreground tabular-nums"
      aria-hidden="true"
    >
      {{ formaterPosition(son.dureeMs ?? 0) }}
    </p>
  </div>
</template>
