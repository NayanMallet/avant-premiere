<script setup lang="ts">
import { computed } from "vue";

import { useStockage } from "../api/requetes";
import { tailleLisible } from "../octets";

/** Écran 12, section « Stockage » : la jauge et sa répartition (ligne 15). */
const stockage = useStockage();

const pourcentage = computed(() => {
  const donnees = stockage.data.value;
  if (donnees === undefined || donnees.limiteOctets === 0) return 0;
  return Math.min(100, Math.round((donnees.utiliseOctets / donnees.limiteOctets) * 100));
});
</script>

<template>
  <section
    id="stockage"
    aria-labelledby="titre-stockage"
    class="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-5 sm:p-6"
  >
    <h2 id="titre-stockage" class="m-0 text-xl font-extrabold">Stockage</h2>
    <p v-if="stockage.isPending.value" class="m-0 text-muted-foreground">Chargement…</p>
    <p v-else-if="stockage.isError.value" role="alert" class="m-0 font-bold text-primary-text">
      Impossible de mesurer ton stockage.
    </p>
    <template v-else-if="stockage.data.value">
      <p class="m-0">
        <span class="text-[28px] font-extrabold tabular-nums">
          {{ tailleLisible(stockage.data.value.utiliseOctets) }}
        </span>
        <span class="text-muted-foreground">
          utilisés sur {{ tailleLisible(stockage.data.value.limiteOctets) }}
        </span>
      </p>
      <div
        role="meter"
        aria-label="Espace utilisé"
        :aria-valuenow="pourcentage"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuetext="`${pourcentage} %`"
        class="h-2.5 overflow-hidden rounded-full bg-muted-2"
      >
        <div class="h-full rounded-full bg-primary" :style="{ width: `${pourcentage}%` }" />
      </div>
      <ul class="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-sm text-foreground-2">
        <li>Sons originaux · {{ tailleLisible(stockage.data.value.detail.originaux) }}</li>
        <li>Versions · {{ tailleLisible(stockage.data.value.detail.versions) }}</li>
        <li>Pochettes · {{ tailleLisible(stockage.data.value.detail.pochettes) }}</li>
      </ul>
    </template>
  </section>
</template>
