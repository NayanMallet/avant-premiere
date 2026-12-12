<script setup lang="ts">
import logoSombre from "@/assets/brand/avant-premiere-darkmode.svg";
import logoClair from "@/assets/brand/avant-premiere-lightmode.svg";

/**
 * Le logo de la marque. Les deux fichiers sont dans le bundle et le thème
 * choisit lequel s'affiche (variante `dark:` portée par html[data-theme]) :
 * rien à attendre au chargement, pas de saut. `sombre` force la version
 * claire du texte, pour un fond toujours sombre quel que soit le thème.
 * La hauteur vient de la classe passée au composant (h-8 par défaut).
 */
const props = withDefaults(defineProps<{ fond?: "theme" | "sombre" }>(), { fond: "theme" });
</script>

<template>
  <span class="inline-flex h-8 shrink-0">
    <img
      v-if="props.fond === 'sombre'"
      :src="logoSombre"
      alt="Avant-première"
      class="block h-full w-auto"
    />
    <template v-else>
      <img :src="logoClair" alt="Avant-première" class="block h-full w-auto dark:hidden" />
      <img :src="logoSombre" alt="Avant-première" class="hidden h-full w-auto dark:block" />
    </template>
  </span>
</template>
