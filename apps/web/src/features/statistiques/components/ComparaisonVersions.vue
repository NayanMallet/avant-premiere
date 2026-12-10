<script setup lang="ts">
import { computed } from "vue";

import { useComparaison } from "../api/requetes";
import { pourcentage } from "../format";

/** Écran 3 : les versions du son côte à côte ; la plus votée est « En tête ». */
const props = defineProps<{ sonId: string }>();

const comparaison = useComparaison(() => props.sonId);
const versions = computed(() => comparaison.data.value?.versions ?? []);
const enTete = computed(() => {
  const meilleur = Math.max(0, ...versions.value.map((version) => version.votes));
  const premieres = versions.value.filter((version) => version.votes === meilleur);
  return meilleur > 0 && premieres.length === 1 ? premieres[0]?.versionId : undefined;
});
</script>

<template>
  <section
    v-if="versions.length > 1"
    aria-labelledby="titre-comparaison"
    class="flex flex-col gap-3"
  >
    <h2 id="titre-comparaison" class="m-0 text-xl font-extrabold">Comparer les versions</h2>
    <p class="m-0 text-sm text-foreground-2">
      Même durée : tes proches basculent d’un mix à l’autre sans perdre le fil.
    </p>
    <ul class="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
      <li
        v-for="version in versions"
        :key="version.versionId"
        class="flex flex-col gap-3 rounded-[22px] border bg-card p-4"
        :class="version.versionId === enTete ? 'border-primary' : 'border-border'"
      >
        <h3 class="m-0 flex items-center justify-between gap-2 text-lg font-extrabold">
          {{ version.libelle }}
          <span
            v-if="version.versionId === enTete"
            class="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary-text"
          >
            En tête
          </span>
        </h3>
        <dl class="m-0 grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt class="text-muted-foreground">Votes</dt>
            <dd class="m-0 text-xl font-extrabold tabular-nums">{{ version.votes }}</dd>
          </div>
          <div>
            <dt class="text-muted-foreground">Écoutes</dt>
            <dd class="m-0 text-xl font-extrabold tabular-nums">{{ version.ecoutes }}</dd>
          </div>
          <div>
            <dt class="text-muted-foreground">Complète</dt>
            <dd class="m-0 text-xl font-extrabold tabular-nums">
              {{ pourcentage(version.tauxEcouteComplete) }}
            </dd>
          </div>
          <div>
            <dt class="text-muted-foreground">Réécoutes</dt>
            <dd class="m-0 text-xl font-extrabold tabular-nums">{{ version.reecoutes }}</dd>
          </div>
        </dl>
      </li>
    </ul>
  </section>
</template>
