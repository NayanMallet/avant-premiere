<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";

import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import type { SonPublic } from "../types";

/**
 * Écran 11, « Sons publiés » : un son public s'écoute ici, sans lien ni
 * écoute comptée (écart M7g) ; les inédits passent toujours par un partage.
 */
defineProps<{ sons: readonly SonPublic[] }>();

const audio = new Audio();
const enCours = ref<string | null>(null);
const enLecture = ref(false);
const position = ref(0);
audio.addEventListener("timeupdate", () => {
  position.value = audio.currentTime * 1000;
});
audio.addEventListener("pause", () => {
  enLecture.value = false;
});
audio.addEventListener("play", () => {
  enLecture.value = true;
});
onBeforeUnmount(() => {
  audio.pause();
  audio.removeAttribute("src");
});

async function basculer(son: SonPublic): Promise<void> {
  if (son.ecouteUrl === null) return;
  if (enCours.value === son.id) {
    if (audio.paused) await audio.play();
    else audio.pause();
    return;
  }
  enCours.value = son.id;
  position.value = 0;
  audio.src = son.ecouteUrl;
  try {
    await audio.play();
    annoncer(`Lecture de « ${son.titre} ».`);
  } catch {
    annoncer(`Lecture de « ${son.titre} » impossible.`);
  }
}

function joue(son: SonPublic): boolean {
  return enCours.value === son.id && enLecture.value;
}
</script>

<template>
  <ul class="m-0 flex list-none flex-col gap-1 p-0">
    <li v-for="son in sons" :key="son.id" class="flex min-h-16 items-center gap-3 py-1">
      <Pochette
        :graine="son.id"
        :url="son.pochetteUrl"
        class="size-[52px] shrink-0 rounded-[9px]"
      />
      <span class="min-w-0 flex-auto">
        <span
          class="block truncate text-[15px] font-bold"
          :class="enCours === son.id ? 'text-primary-text' : ''"
          >{{ son.titre }}</span
        >
        <span class="block text-[13px] text-muted-foreground tabular-nums">
          <template v-if="enCours === son.id">{{ formaterPosition(position) }} / </template
          >{{ formaterPosition(son.dureeMs) }}
        </span>
      </span>
      <button
        v-if="son.ecouteUrl !== null"
        type="button"
        class="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground hover:brightness-105"
        :aria-label="`${joue(son) ? 'Mettre en pause' : 'Écouter'} « ${son.titre} »`"
        @click="basculer(son)"
      >
        <Icone :nom="joue(son) ? 'pause' : 'lecture'" :taille="18" />
      </button>
    </li>
  </ul>
</template>
