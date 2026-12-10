<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { formaterPosition } from "@/shared/lib/temps";

import { useComparaison, useSonStatistiques, useStatistiquesSon } from "../api/requetes";
import { pourcentage } from "../format";

import ComparaisonVersions from "./ComparaisonVersions.vue";
import TimelineVivante from "./TimelineVivante.vue";

/** Écran 3 : les statistiques d'un son, toutes versions ou une seule. */
const props = defineProps<{ sonId: string }>();

const versionId = ref("");
const son = useSonStatistiques(() => props.sonId);
const stats = useStatistiquesSon(() => props.sonId, versionId);
const comparaison = useComparaison(() => props.sonId);

/** Q7 : la ligne 75 ne rend pas les réécoutes ; on additionne celles de chaque version (76). */
const reecoutes = computed(() => {
  const versions = comparaison.data.value?.versions ?? [];
  const choisies =
    versionId.value === ""
      ? versions
      : versions.filter((version) => version.versionId === versionId.value);
  return choisies.reduce((total, version) => total + version.reecoutes, 0);
});
const pic = computed(() => stats.data.value?.pic ?? null);
</script>

<template>
  <p v-if="son.isPending.value" role="status" class="m-0 text-foreground-2">
    Chargement des statistiques…
  </p>
  <p v-else-if="son.isError.value" role="alert" class="m-0 text-primary-text">
    {{ son.error.value?.message }}
  </p>
  <div v-else-if="son.data.value" class="flex flex-col gap-8">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="m-0 text-xs font-bold tracking-wider text-muted-foreground uppercase">
          Statistiques du son
        </p>
        <h1 class="m-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em]">
          {{ son.data.value.titre }}
        </h1>
        <p class="m-0 text-sm text-foreground-2">
          {{ formaterPosition(son.data.value.dureeMs ?? 0) }} ·
          {{ son.data.value.versions.length }}
          {{ son.data.value.versions.length > 1 ? "versions" : "version" }}
        </p>
      </div>
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1 text-sm font-bold">
          Afficher
          <select
            v-model="versionId"
            class="h-11 rounded-md border border-input bg-muted px-3 text-sm font-normal"
          >
            <option value="">Toutes les versions</option>
            <option
              v-for="version in son.data.value.versions"
              :key="version.id"
              :value="version.id"
            >
              {{ version.libelle }}
            </option>
          </select>
        </label>
        <RouterLink
          :to="`/sons/${sonId}`"
          class="inline-flex min-h-11 items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline"
        >
          Modifier le son
        </RouterLink>
      </div>
    </header>

    <template v-if="stats.data.value">
      <dl class="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="rounded-[22px] border border-border bg-card p-4">
          <dt class="text-sm font-bold text-foreground-2">Écoutes</dt>
          <dd class="m-0 text-3xl font-extrabold tabular-nums">{{ stats.data.value.ecoutes }}</dd>
        </div>
        <div class="rounded-[22px] border border-border bg-card p-4">
          <dt class="text-sm font-bold text-foreground-2">Proches</dt>
          <dd class="m-0 text-3xl font-extrabold tabular-nums">
            {{ stats.data.value.auditeurs }}
          </dd>
          <dd class="m-0 text-xs text-muted-foreground">
            dont {{ stats.data.value.auditeursAnonymes }} en anonyme
          </dd>
        </div>
        <div class="rounded-[22px] border border-border bg-card p-4">
          <dt class="text-sm font-bold text-foreground-2">Écoute complète</dt>
          <dd class="m-0 text-3xl font-extrabold tabular-nums">
            {{ pourcentage(stats.data.value.tauxEcouteComplete) }}
          </dd>
        </div>
        <div class="rounded-[22px] border border-border bg-card p-4">
          <dt class="text-sm font-bold text-foreground-2">
            <abbr title="Nombre de fois qu’un passage a été rejoué" class="no-underline">
              Réécoutes
            </abbr>
          </dt>
          <dd class="m-0 text-3xl font-extrabold tabular-nums">{{ reecoutes }}</dd>
        </div>
      </dl>

      <p
        v-if="!stats.data.value.assezDeDonnees"
        class="m-0 rounded-2xl bg-primary-soft p-4 text-sm"
      >
        <strong>Pas encore assez d’écoutes pour conclure.</strong>
        {{ stats.data.value.auditeurs }}
        {{ stats.data.value.auditeurs > 1 ? "proches ont" : "proche a" }} écouté ce son. Attends
        l’avis d’au moins 5 proches avant de comparer les versions ou de décider.
      </p>

      <p v-if="pic" class="m-0 text-sm">
        <strong>Passage le plus réécouté :</strong>
        {{ formaterPosition(pic.debutMs) }} – {{ formaterPosition(pic.finMs) }} ·
        {{ pic.lectures }} lectures
      </p>

      <TimelineVivante
        :titre="son.data.value.titre"
        :duree-ms="son.data.value.dureeMs ?? 0"
        :sections="son.data.value.sections ?? []"
        :lectures="stats.data.value.lecturesParPassage.valeurs"
        :pas-ms="stats.data.value.lecturesParPassage.pasMs"
        :retention="stats.data.value.retention"
      />
    </template>

    <ComparaisonVersions :son-id="sonId" />
  </div>
</template>
