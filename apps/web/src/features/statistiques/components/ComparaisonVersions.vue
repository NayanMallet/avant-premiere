<script setup lang="ts">
import { computed } from "vue";

import { useComparaison } from "../api/requetes";
import { lectureComparaison, pourcentage } from "../format";

/** Écran 3 : les versions du son côte à côte ; la plus votée est « En tête ». */
const props = defineProps<{ sonId: string }>();
const emit = defineEmits<{ ecouter: [versionId: string] }>();

const comparaison = useComparaison(() => props.sonId);
const versions = computed(() => comparaison.data.value?.versions ?? []);
const totalVotes = computed(() => versions.value.reduce((total, v) => total + v.votes, 0));
const enTete = computed(() => {
  const meilleur = Math.max(0, ...versions.value.map((version) => version.votes));
  const premieres = versions.value.filter((version) => version.votes === meilleur);
  return meilleur > 0 && premieres.length === 1 ? premieres[0]?.versionId : undefined;
});
const part = (votes: number) => (totalVotes.value === 0 ? null : votes / totalVotes.value);
const lecture = computed(() => lectureComparaison(versions.value));
</script>

<template>
  <section
    v-if="versions.length > 1"
    aria-labelledby="titre-comparaison"
    class="flex flex-col gap-3 rounded-[22px] border border-border bg-card p-5"
  >
    <h2 id="titre-comparaison" class="m-0 text-xl font-extrabold tracking-[-0.025em]">
      Comparer les versions
    </h2>
    <p class="m-0 text-sm text-foreground-2">
      Même durée : tes proches basculent d’un mix à l’autre sans perdre le fil.
      <template v-if="totalVotes > 0">
        {{ totalVotes }} {{ totalVotes > 1 ? "votes" : "vote" }}.
      </template>
    </p>
    <ul class="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
      <li
        v-for="version in versions"
        :key="version.versionId"
        class="flex flex-col gap-3 rounded-[18px] border p-3.5"
        :class="
          version.versionId === enTete
            ? 'border-success-line bg-success-soft'
            : 'border-border bg-card'
        "
      >
        <div>
          <h3 class="m-0 flex items-center justify-between gap-2 text-[17px] font-extrabold">
            {{ version.libelle.split(" · ")[0] }}
            <span
              v-if="version.versionId === enTete"
              class="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-extrabold text-success-text"
            >
              En tête
            </span>
          </h3>
          <p class="m-0 text-[13px] text-muted-foreground">
            <template v-if="version.libelle.includes(' · ')">
              {{ version.libelle.split(" · ").slice(1).join(" · ") }} ·
            </template>
            {{ version.votes }} {{ version.votes > 1 ? "votes" : "vote" }}
          </p>
        </div>
        <dl class="m-0 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <div>
            <dt class="text-xs text-muted-foreground">Votes</dt>
            <dd class="m-0 text-[17px] font-extrabold tabular-nums">
              {{ pourcentage(part(version.votes)) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">Écoutes</dt>
            <dd class="m-0 text-[17px] font-extrabold tabular-nums">{{ version.ecoutes }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">Complète</dt>
            <dd class="m-0 text-[17px] font-extrabold tabular-nums">
              {{ pourcentage(version.tauxEcouteComplete) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted-foreground">Réécoutes</dt>
            <dd class="m-0 text-[17px] font-extrabold tabular-nums">{{ version.reecoutes }}</dd>
          </div>
        </dl>
        <div class="h-1.5 rounded-full bg-muted-2" aria-hidden="true">
          <div
            class="h-full rounded-full"
            :class="version.versionId === enTete ? 'bg-success-text' : 'bg-muted-foreground'"
            :style="{ width: `${String(Math.round((part(version.votes) ?? 0) * 100))}%` }"
          />
        </div>
        <button
          type="button"
          class="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[22px] border border-input bg-transparent text-sm font-bold hover:bg-muted"
          :aria-label="`Écouter ${version.libelle}`"
          @click="emit('ecouter', version.versionId)"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path
              d="M8.5 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L10 4.74a1 1 0 0 0-1.5.86z"
            />
          </svg>
          Écouter
        </button>
      </li>
    </ul>
    <p
      v-if="lecture"
      class="m-0 rounded-2xl border border-chaleur-1/40 bg-chaleur-1/10 p-3.5 text-sm leading-5"
    >
      <strong>Lecture</strong> · {{ lecture }}
    </p>
  </section>
</template>
