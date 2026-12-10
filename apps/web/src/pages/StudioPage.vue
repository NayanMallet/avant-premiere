<script setup lang="ts">
import { RouterLink } from "vue-router";

import { useMonCompte } from "@/features/compte";

const compte = useMonCompte();
</script>

<template>
  <div class="flex flex-col gap-3">
    <div
      v-if="compte.isPending.value"
      class="h-9 w-64 animate-pulse rounded-md bg-muted"
      aria-hidden="true"
    />
    <h1 v-else class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
      Bonjour, {{ compte.data.value?.prenom }}.
    </h1>
    <p class="m-0 max-w-prose text-[15px] leading-[22px] text-foreground-2">
      Importe tes sons, range leurs versions et prépare-les avant de les faire écouter. Les partages
      et les statistiques arrivent avec les prochaines versions.
    </p>
    <div class="flex flex-wrap gap-3">
      <RouterLink
        to="/importer"
        class="inline-flex min-h-12 items-center rounded-3xl bg-primary px-[22px] text-[15px] font-extrabold text-primary-foreground no-underline"
        >Importer des sons</RouterLink
      >
      <RouterLink
        to="/sons"
        class="inline-flex min-h-12 items-center rounded-3xl border border-input bg-muted px-[22px] text-[15px] font-bold text-foreground no-underline"
        >Voir mes sons</RouterLink
      >
    </div>
  </div>
</template>
