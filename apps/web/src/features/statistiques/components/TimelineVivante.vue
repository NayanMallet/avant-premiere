<script setup lang="ts">
import { computed } from "vue";

import { formaterPosition } from "@/shared/lib/temps";

import { maxSur, partAu, parties, pourcentage } from "../format";

/**
 * Écran 3 : la carte de chaleur des réécoutes (barres) et la rétention
 * (courbe). Le dessin est décoratif ; les mêmes données sont lisibles dans
 * le tableau qui suit, pour le clavier et les lecteurs d'écran.
 */
const props = defineProps<{
  titre: string;
  dureeMs: number;
  sections: readonly { readonly libelle: string; readonly debutMs: number }[];
  lectures: readonly number[];
  pasMs: number;
  retention: readonly { readonly positionMs: number; readonly part: number }[];
  commentairesParPartie?: readonly number[];
}>();

const BARRES = 90;
const max = computed(() => Math.max(1, ...props.lectures));
const barres = computed(() => {
  const parBarre = Math.max(1, Math.ceil(props.lectures.length / BARRES));
  return Array.from({ length: Math.ceil(props.lectures.length / parBarre) }, (_, index) =>
    Math.max(0, ...props.lectures.slice(index * parBarre, (index + 1) * parBarre)),
  );
});
const courbe = computed(() => {
  if (props.retention.length === 0 || props.dureeMs === 0) return "";
  return props.retention
    .map((point, index) => {
      const x = (point.positionMs / props.dureeMs) * 1000;
      const y = 100 - point.part * 100;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
});
const lignes = computed(() =>
  parties(props.sections, props.dureeMs).map((partie) => ({
    ...partie,
    encore: partAu(props.retention, partie.debutMs),
    reecoutes: maxSur(props.lectures, props.pasMs, partie),
  })),
);
const reperes = computed(() =>
  Array.from({ length: Math.floor(props.dureeMs / 30_000) + 1 }, (_, i) => i * 30_000),
);

function intensite(valeur: number): string {
  const part = valeur / max.value;
  if (part > 0.75) return "bg-primary";
  if (part > 0.4) return "bg-primary/70";
  if (part > 0) return "bg-primary/35";
  return "bg-muted-2";
}
</script>

<template>
  <section aria-labelledby="titre-timeline" class="flex flex-col gap-3">
    <h2 id="titre-timeline" class="m-0 text-xl font-extrabold">Timeline vivante</h2>
    <p class="m-0 text-sm text-foreground-2">
      Les barres sont colorées selon les réécoutes ; la courbe montre qui écoute encore.
    </p>
    <div class="rounded-[22px] border border-border bg-card p-4" aria-hidden="true">
      <div class="flex h-24 items-end gap-px">
        <span
          v-for="(valeur, index) in barres"
          :key="index"
          class="flex-1 rounded-sm"
          :class="intensite(valeur)"
          :style="{ height: `${String(20 + (valeur / max) * 80)}%` }"
        />
      </div>
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" class="mt-2 h-20 w-full">
        <path
          :d="courbe"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          class="text-foreground-2"
        />
      </svg>
      <div class="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span v-for="repere in reperes" :key="repere">{{ formaterPosition(repere) }}</span>
      </div>
    </div>

    <details class="rounded-2xl border border-border p-3">
      <summary class="min-h-11 cursor-pointer content-center font-bold">
        Voir les données en tableau
      </summary>
      <table class="mt-2 w-full border-collapse text-sm">
        <caption class="sr-only">
          Données par partie du son
          {{
            titre
          }}
        </caption>
        <thead>
          <tr class="text-left text-xs text-muted-foreground uppercase">
            <th scope="col" class="p-2">Partie</th>
            <th scope="col" class="p-2">Début</th>
            <th scope="col" class="p-2 text-right">Encore à l’écoute</th>
            <th scope="col" class="p-2 text-right">Lectures (max.)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ligne in lignes" :key="ligne.debutMs" class="border-t border-border">
            <th scope="row" class="p-2 text-left">{{ ligne.libelle }}</th>
            <td class="p-2 tabular-nums">{{ formaterPosition(ligne.debutMs) }}</td>
            <td class="p-2 text-right tabular-nums">{{ pourcentage(ligne.encore) }}</td>
            <td class="p-2 text-right tabular-nums">{{ ligne.reecoutes }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </section>
</template>
