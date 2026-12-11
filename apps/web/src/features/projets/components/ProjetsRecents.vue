<script setup lang="ts">
import { RouterLink } from "vue-router";

import Pochette from "@/shared/ui/Pochette.vue";

import { useProjetsRecents } from "../api/requetes";

/** Sous la navigation du studio : les deux derniers projets, à un clic. */
const projets = useProjetsRecents();

const TYPES = { ep: "EP", album: "Album" } as const;
</script>

<template>
  <div v-if="(projets.data.value?.elements.length ?? 0) > 0" class="flex flex-col gap-1">
    <p
      id="titre-projets-recents"
      class="m-0 mb-1 px-2.5 text-xs leading-4 font-bold tracking-[0.06em] text-muted-foreground uppercase"
    >
      Projets récents
    </p>
    <ul aria-labelledby="titre-projets-recents" class="m-0 flex list-none flex-col gap-0.5 p-0">
      <li v-for="projet in projets.data.value?.elements" :key="projet.id">
        <RouterLink
          :to="`/projets/${projet.id}`"
          class="flex min-h-[52px] items-center gap-2.5 rounded-[10px] px-2.5 py-1 text-foreground no-underline hover:bg-muted"
        >
          <Pochette
            :graine="projet.id"
            :url="projet.pochetteUrl"
            class="size-9 shrink-0 rounded-[7px]"
          />
          <span class="min-w-0">
            <span class="block truncate text-sm leading-[18px] font-bold">{{ projet.titre }}</span>
            <span class="block text-xs leading-4 text-muted-foreground">
              {{ TYPES[projet.type] }} · {{ projet.sons }} {{ projet.sons > 1 ? "sons" : "son" }}
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
