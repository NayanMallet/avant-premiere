<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import {
  useBibliotheque,
  useProjet,
  useSonsDuProjet,
  useStatistiquesProjet,
} from "../api/requetes";
import { LIBELLES_TYPE, selection, sortiePrevue } from "../format";

import PanneauTracklist from "./PanneauTracklist.vue";
import TableClassement from "./TableClassement.vue";
import TuilesChiffres from "./TuilesChiffres.vue";

/**
 * Écran 2 : le tableau de bord d'un projet (chiffres, classement, décisions,
 * tracklist). « Partager » ouvre la fenêtre de la page Partages sur ce projet.
 */
const props = defineProps<{ projetId: string }>();

const projet = useProjet(() => props.projetId);
const sons = useSonsDuProjet(() => props.projetId);
const stats = useStatistiquesProjet(() => props.projetId);

const elements = computed(() => sons.data.value?.elements ?? []);
const candidats = computed(() => elements.value.filter((son) => son.decision !== "ecarte").length);

// Durée et versions de chaque son : la liste des sons de l'artiste (ligne 30).
const bibliotheque = useBibliotheque();
const infos = computed(
  () =>
    new Map(
      (bibliotheque.data.value?.elements ?? []).map((son) => [
        son.id,
        { dureeMs: son.dureeMs, versions: son.versions },
      ]),
    ),
);
const durees = computed(
  () => new Map([...infos.value].map(([id, info]) => [id, info.dureeMs] as const)),
);

const BOUTON =
  "inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2";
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
        <p class="m-0 flex items-center gap-2 text-sm text-foreground-2">
          <Icone nom="calendrier" :taille="16" />
          {{ sortiePrevue(projet.data.value.sortiePrevueLe) }} ·
          {{ selection(candidats, projet.data.value.placesVisees) }}
        </p>
      </div>
      <nav aria-label="Actions du projet" class="flex flex-wrap gap-2">
        <RouterLink to="/importer" :class="BOUTON">
          <Icone nom="importer" :taille="16" />
          Importer
        </RouterLink>
        <RouterLink to="/sondages" :class="BOUTON">
          <Icone nom="sondages" :taille="16" />
          Nouveau sondage
        </RouterLink>
        <RouterLink :to="`/projets/${projetId}/modifier`" :class="BOUTON">
          <Icone nom="modifier" :taille="16" />
          Modifier le projet
        </RouterLink>
        <RouterLink
          :to="{ path: '/partages', query: { projet: projetId } }"
          :aria-label="`Partager « ${projet.data.value.titre} »`"
          class="inline-flex min-h-11 items-center gap-2 rounded-[22px] bg-primary px-5 text-sm font-extrabold text-primary-foreground no-underline hover:brightness-105"
        >
          <Icone nom="partager" :taille="16" />
          Partager
        </RouterLink>
      </nav>
    </header>

    <TuilesChiffres v-if="stats.data.value" :stats="stats.data.value" />
    <p
      v-if="stats.data.value && stats.data.value.auditeurs < 5"
      class="m-0 rounded-2xl bg-primary-soft p-4 text-sm"
    >
      <strong>Pas encore assez d’écoutes pour conclure.</strong>
      Attends l’avis d’au moins 5 proches avant de comparer ou de décider.
    </p>

    <div class="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
      <TableClassement
        :projet-id="projetId"
        :titre-projet="projet.data.value.titre"
        :sons="elements"
        :verrouille="projet.data.value.valide"
        :infos="infos"
      />
      <PanneauTracklist :projet="projet.data.value" :sons="elements" :durees="durees" />
    </div>
  </div>
</template>
