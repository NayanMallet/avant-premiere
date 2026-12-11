<script setup lang="ts">
import { RouterLink } from "vue-router";

import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useProjets } from "../api/requetes";
import { LIBELLES_TYPE, selection } from "../format";

/** Les EP et albums de l'artiste, avec l'état de leur tracklist. */
const projets = useProjets();
</script>

<template>
  <section class="flex flex-col gap-6" aria-labelledby="titre-projets">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 id="titre-projets" class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
          Projets
        </h1>
        <p class="mt-1 mb-0 text-[15px] text-foreground-2">
          Rassemble tes sons en EP ou en album, puis choisis ceux qui feront la tracklist.
        </p>
      </div>
      <RouterLink
        to="/projets/nouveau"
        class="inline-flex min-h-12 items-center gap-2 rounded-3xl bg-primary px-[22px] text-[15px] font-extrabold text-primary-foreground no-underline"
      >
        <Icone nom="plus" />
        Nouveau projet
      </RouterLink>
    </header>

    <p v-if="projets.isPending.value" role="status" class="m-0 text-foreground-2">
      Chargement des projets…
    </p>
    <p v-else-if="projets.isError.value" role="alert" class="m-0 text-primary-text">
      {{ projets.error.value?.message }}
    </p>
    <p
      v-else-if="projets.data.value?.elements.length === 0"
      class="m-0 rounded-2xl border border-dashed border-input bg-card p-4 text-sm text-foreground-2"
    >
      Aucun projet pour l’instant. Crée ton premier EP ou album à partir de tes sons.
    </p>
    <ul v-else class="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
      <li
        v-for="projet in projets.data.value?.elements"
        :key="projet.id"
        class="relative flex items-center gap-4 rounded-[22px] border border-border bg-card p-4"
      >
        <Pochette
          :graine="projet.id"
          :url="projet.pochetteUrl"
          class="size-20 shrink-0 rounded-2xl"
        />
        <div class="flex min-w-0 flex-col gap-1">
          <p class="m-0 text-xs font-bold tracking-wider text-muted-foreground uppercase">
            {{ LIBELLES_TYPE[projet.type] }} · {{ projet.sons }}
            {{ projet.sons > 1 ? "sons" : "son" }}
          </p>
          <h2 class="m-0 truncate text-lg font-extrabold">
            <RouterLink
              :to="`/projets/${projet.id}`"
              class="text-foreground no-underline after:absolute after:inset-0 after:content-['']"
            >
              {{ projet.titre }}
            </RouterLink>
          </h2>
          <p class="m-0 text-sm text-foreground-2">
            <span v-if="projet.valide" class="inline-flex items-center gap-1 font-bold">
              <Icone nom="cadenas" :taille="14" /> Tracklist validée
            </span>
            <span v-else>{{ selection(projet.sons, projet.placesVisees) }}</span>
          </p>
        </div>
      </li>
    </ul>
  </section>
</template>
