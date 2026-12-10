<script setup lang="ts">
import { computed } from "vue";

import { LIBELLES_STATUT } from "../format";

import type { StatutTraitement } from "../types";

/** Étiquette du statut de traitement : le texte porte le sens, la couleur l'appuie. */
const props = defineProps<{ statut: StatutTraitement }>();

const classes = computed(
  () =>
    ({
      pret: "bg-success-soft text-success-text",
      echec: "bg-primary-soft text-primary-text",
      en_traitement: "bg-muted-2 text-foreground-2",
      attente_audio: "bg-muted-2 text-foreground-2",
    })[props.statut],
);
</script>

<template>
  <span
    class="inline-flex h-[22px] items-center gap-1.5 rounded-[11px] px-2 text-[11px] font-extrabold"
    :class="classes"
  >
    <span
      v-if="statut === 'en_traitement'"
      class="size-2 animate-pulse rounded-full bg-current motion-reduce:animate-none"
      aria-hidden="true"
    />
    {{ LIBELLES_STATUT[statut] }}
  </span>
</template>
