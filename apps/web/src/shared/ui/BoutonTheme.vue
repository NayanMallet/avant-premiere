<script setup lang="ts">
import { computed } from "vue";

import { useTheme } from "@/shared/preferences/theme";

import { annoncer } from "./annonce";
import { Button } from "./button";

const theme = useTheme();
const libelle = computed(() =>
  theme.estSombre ? "Passer en mode clair" : "Passer en mode sombre",
);

function basculer(): void {
  theme.basculer();
  annoncer(theme.estSombre ? "Mode sombre activé." : "Mode clair activé.");
}
</script>

<template>
  <Button variante="icone" type="button" :aria-label="libelle" :title="libelle" @click="basculer">
    <svg
      v-if="theme.estSombre"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path
        d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
      />
    </svg>
    <svg
      v-else
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
    </svg>
  </Button>
</template>
