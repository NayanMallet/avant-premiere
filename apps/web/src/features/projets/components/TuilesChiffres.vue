<script setup lang="ts">
import { pourcentage } from "../format";

import type { StatistiquesProjet } from "../types";

/** Les quatre chiffres de l'écran 2, en tête du tableau de bord. */
defineProps<{ stats: StatistiquesProjet }>();
</script>

<template>
  <dl class="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
    <div class="rounded-[22px] border border-border bg-card p-4">
      <dt class="text-sm font-bold text-foreground-2">Écoutes</dt>
      <dd class="m-0 text-3xl font-extrabold tabular-nums">{{ stats.ecoutes }}</dd>
    </div>
    <div class="rounded-[22px] border border-border bg-card p-4">
      <dt class="text-sm font-bold text-foreground-2">Proches à l’écoute</dt>
      <dd class="m-0 text-3xl font-extrabold tabular-nums">{{ stats.auditeurs }}</dd>
      <dd class="m-0 text-xs text-muted-foreground">
        dont {{ stats.auditeursAnonymes }} en anonyme
      </dd>
    </div>
    <div class="rounded-[22px] border border-border bg-card p-4">
      <dt class="text-sm font-bold text-foreground-2">Taux d’écoute complète</dt>
      <dd class="m-0 text-3xl font-extrabold tabular-nums">
        {{ pourcentage(stats.tauxEcouteComplete) }}
      </dd>
      <dd class="m-0 text-xs text-muted-foreground">moyenne pondérée par les écoutes</dd>
    </div>
    <div class="rounded-[22px] border border-border bg-card p-4">
      <dt class="text-sm font-bold text-foreground-2">Votes</dt>
      <dd class="m-0 text-3xl font-extrabold tabular-nums">{{ stats.votes }}</dd>
    </div>
  </dl>
</template>
