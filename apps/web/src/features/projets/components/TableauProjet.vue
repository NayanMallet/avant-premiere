<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

import Pochette from "@/shared/ui/Pochette.vue";

import { useProjet, useSonsDuProjet, useStatistiquesProjet } from "../api/requetes";
import { LIBELLES_TYPE, selection, sortiePrevue } from "../format";

import PanneauTracklist from "./PanneauTracklist.vue";
import TableClassement from "./TableClassement.vue";
import TuilesChiffres from "./TuilesChiffres.vue";

/**
 * Écran 2 : le tableau de bord d'un projet (chiffres, classement, décisions,
 * tracklist). Partager le projet vient d'une autre fonctionnalité, par le slot « partages ».
 */
const props = defineProps<{ projetId: string }>();
defineSlots<{
  partages?: (portee: { projetId: string; titre: string; pret: boolean }) => unknown;
}>();

const projet = useProjet(() => props.projetId);
const sons = useSonsDuProjet(() => props.projetId);
const stats = useStatistiquesProjet(() => props.projetId);

const elements = computed(() => sons.data.value?.elements ?? []);
const candidats = computed(() => elements.value.filter((son) => son.decision !== "ecarte").length);
</script>

<template>
  <p v-if="projet.isPending.value" role="status" class="m-0 text-foreground-2">
    Chargement du projet…
  </p>
  <p v-else-if="projet.isError.value" role="alert" class="m-0 text-primary-text">
    {{ projet.error.value?.message }}
  </p>
  <div v-else-if="projet.data.value" class="flex flex-col gap-8">
    <header class="flex flex-wrap items-center gap-5">
      <Pochette
        :graine="projet.data.value.id"
        :url="projet.data.value.pochetteUrl"
        class="size-24 shrink-0 rounded-2xl"
      />
      <div class="flex min-w-0 flex-auto flex-col gap-1">
        <p class="m-0 text-xs font-bold tracking-wider text-muted-foreground uppercase">
          Projet · {{ LIBELLES_TYPE[projet.data.value.type] }}
        </p>
        <h1 class="m-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em]">
          {{ projet.data.value.titre }}
        </h1>
        <p class="m-0 text-sm text-foreground-2">
          {{ sortiePrevue(projet.data.value.sortiePrevueLe) }} ·
          {{ selection(candidats, projet.data.value.placesVisees) }}
        </p>
      </div>
      <RouterLink
        :to="`/projets/${projetId}/modifier`"
        class="inline-flex min-h-11 items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline"
      >
        Modifier le projet
      </RouterLink>
    </header>

    <TuilesChiffres v-if="stats.data.value" :stats="stats.data.value" />
    <p
      v-if="stats.data.value && stats.data.value.auditeurs < 5"
      class="m-0 rounded-2xl bg-primary-soft p-4 text-sm"
    >
      <strong>Pas encore assez d’écoutes pour conclure.</strong>
      Attends l’avis d’au moins 5 proches avant de comparer ou de décider.
    </p>

    <div class="grid gap-6 xl:grid-cols-[1fr_320px]">
      <TableClassement
        :projet-id="projetId"
        :sons="elements"
        :verrouille="projet.data.value.valide"
      />
      <PanneauTracklist :projet="projet.data.value" :sons="elements" />
    </div>

    <section
      v-if="$slots.partages"
      aria-labelledby="titre-partager-projet"
      class="flex flex-col gap-4 border-t border-border pt-8"
    >
      <h2 id="titre-partager-projet" class="m-0 text-2xl font-extrabold">Partager le projet</h2>
      <p class="m-0 text-sm text-foreground-2">
        Tes proches écoutent les sons que tu n’as pas écartés, dans l’ordre du projet.
      </p>
      <slot
        name="partages"
        :projet-id="projetId"
        :titre="projet.data.value.titre"
        :pret="candidats > 0"
      />
    </section>
  </div>
</template>
