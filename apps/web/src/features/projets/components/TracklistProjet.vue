<script setup lang="ts">
import { computed } from "vue";

import { useEcouterDansLeStudio } from "@/shared/lecture/ecouter";
import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useBibliotheque } from "../api/requetes";

import type { EntreeTracklist } from "../types";

defineProps<{ verrouille: boolean }>();
/**
 * Écran 10, « Sons du projet » : l'ordre d'écoute. Les flèches déplacent un
 * son au clavier comme à la souris ; ▶ l'écoute dans le lecteur du studio.
 */
const sons = defineModel<EntreeTracklist[]>({ required: true });
const bibliotheque = useBibliotheque();
const ecouter = useEcouterDansLeStudio();

const details = computed(
  () => new Map((bibliotheque.data.value?.elements ?? []).map((son) => [son.id, son])),
);
const dureeTotale = computed(() =>
  sons.value.reduce((total, son) => total + (details.value.get(son.sonId)?.dureeMs ?? 0), 0),
);
const total = computed(() => {
  const secondes = Math.round(dureeTotale.value / 1000);
  return `${String(Math.floor(secondes / 60))} min ${String(secondes % 60).padStart(2, "0")} s`;
});

function retirer(index: number): void {
  const [retire] = sons.value.splice(index, 1);
  sons.value = [...sons.value];
  if (retire !== undefined) annoncer(`« ${retire.titre} » retiré du projet.`);
}

function deplacer(index: number, sens: -1 | 1): void {
  const cible = index + sens;
  const liste = [...sons.value];
  const [son] = liste.splice(index, 1);
  if (son === undefined || cible < 0 || cible > liste.length) return;
  liste.splice(cible, 0, son);
  sons.value = liste;
  annoncer(`« ${son.titre} » en position ${String(cible + 1)}.`);
}

const classeIcone =
  "grid size-11 shrink-0 place-items-center rounded-full text-foreground-2 hover:bg-muted disabled:opacity-30";
</script>

<template>
  <section aria-labelledby="titre-sons-projet" class="flex flex-col gap-3">
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="titre-sons-projet" class="m-0 flex items-baseline gap-2 text-xl font-extrabold">
        Sons du projet
        <span class="text-muted-foreground tabular-nums">{{ sons.length }}</span>
      </h2>
      <span v-if="sons.length > 0" class="text-[13px] text-muted-foreground tabular-nums">
        {{ total }}
      </span>
    </div>
    <p v-if="verrouille" class="m-0 flex items-center gap-2 text-sm font-bold text-primary-text">
      <Icone nom="cadenas" :taille="16" />
      Tracklist validée : déverrouille-la depuis le projet pour changer ses sons.
    </p>
    <p
      v-if="sons.length === 0"
      class="m-0 rounded-[20px] border border-dashed border-input bg-card p-4 text-sm text-foreground-2"
    >
      <strong class="block text-foreground">Aucun son pour l’instant</strong>
      Ajoute des sons depuis ta bibliothèque.
    </p>
    <ol
      v-else
      class="m-0 flex list-none flex-col gap-0.5 rounded-[20px] border border-border bg-card p-2"
    >
      <li
        v-for="(son, index) in sons"
        :key="son.sonId"
        class="flex items-center gap-2 rounded-[14px] py-1 pr-1 pl-2 hover:bg-muted"
      >
        <span class="w-6 shrink-0 text-center text-sm font-bold text-muted-foreground tabular-nums">
          {{ index + 1 }}
        </span>
        <Pochette
          :graine="son.sonId"
          :url="details.get(son.sonId)?.pochetteUrl ?? null"
          class="size-12 shrink-0 rounded-[10px]"
        />
        <span class="flex min-w-0 flex-auto flex-col">
          <span class="truncate font-bold">{{ son.titre }}</span>
          <span
            v-if="details.get(son.sonId)?.dureeMs"
            class="text-[13px] text-muted-foreground tabular-nums"
          >
            {{ formaterPosition(details.get(son.sonId)?.dureeMs ?? 0) }}
          </span>
        </span>
        <button
          type="button"
          :class="classeIcone"
          :aria-label="`Écouter « ${son.titre} » dans le lecteur du studio`"
          @click="ecouter(son.sonId)"
        >
          <Icone nom="lecture" :taille="18" />
        </button>
        <button
          type="button"
          :class="classeIcone"
          :disabled="verrouille || index === 0"
          :aria-label="`Monter « ${son.titre} »`"
          @click="deplacer(index, -1)"
        >
          <Icone nom="haut" :taille="18" />
        </button>
        <button
          type="button"
          :class="classeIcone"
          :disabled="verrouille || index === sons.length - 1"
          :aria-label="`Descendre « ${son.titre} »`"
          @click="deplacer(index, 1)"
        >
          <Icone nom="haut" :taille="18" class="rotate-180" />
        </button>
        <button
          type="button"
          :class="classeIcone"
          :disabled="verrouille"
          :aria-label="`Retirer « ${son.titre} » du projet`"
          @click="retirer(index)"
        >
          <Icone nom="fermer" :taille="18" />
        </button>
      </li>
    </ol>
    <p class="m-0 text-xs text-muted-foreground">
      Utilise les flèches pour changer l’ordre. Un son peut être dans plusieurs projets à la fois.
    </p>
  </section>
</template>
