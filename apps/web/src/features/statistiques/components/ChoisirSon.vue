<script setup lang="ts">
import { RouterLink } from "vue-router";

import { formaterPosition } from "@/shared/lib/temps";
import Pochette from "@/shared/ui/Pochette.vue";

import { useSonsPourStatistiques } from "../api/requetes";

/** La page « Statistiques » du studio : choisir le son dont on veut lire les chiffres (écran 3). */
const sons = useSonsPourStatistiques();
</script>

<template>
  <div class="flex flex-col gap-6">
    <header>
      <h1 class="m-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em]">Statistiques</h1>
      <p class="m-0 mt-1 max-w-prose text-[15px] text-foreground-2">
        Choisis un son : écoutes, passages réécoutés, rétention, commentaires et versions comparées.
      </p>
    </header>
    <p v-if="sons.isPending.value" role="status" class="m-0 text-foreground-2">
      Chargement des sons…
    </p>
    <p v-else-if="sons.isError.value" role="alert" class="m-0 text-primary-text">
      {{ sons.error.value?.message }}
    </p>
    <p
      v-else-if="(sons.data.value?.elements.length ?? 0) === 0"
      class="m-0 rounded-[22px] border border-dashed border-input bg-card p-6 text-[15px] text-foreground-2"
    >
      Aucun son pour l’instant. Les chiffres arrivent dès que tes proches écoutent.
    </p>
    <ul v-else class="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
      <li v-for="son in sons.data.value?.elements" :key="son.id">
        <RouterLink
          :to="`/sons/${son.id}/statistiques`"
          class="flex items-center gap-3 rounded-[18px] border border-border bg-card p-3 text-foreground no-underline hover:bg-muted"
        >
          <Pochette
            :graine="son.id"
            :url="son.pochetteUrl"
            class="size-12 shrink-0 rounded-[10px]"
          />
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-[15px] font-bold">{{ son.titre }}</span>
            <span class="text-[13px] text-muted-foreground tabular-nums">
              {{ formaterPosition(son.dureeMs ?? 0) }} · {{ son.versions }}
              {{ son.versions > 1 ? "versions" : "version" }}
            </span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
