<script setup lang="ts">
import { computed } from "vue";

/**
 * Une pochette : l'image de l'artiste si elle existe, sinon un dégradé de la
 * maquette choisi de façon stable d'après l'identifiant du son. Décorative :
 * le titre du son est toujours écrit à côté.
 */
const props = defineProps<{ graine: string; url?: string | null | undefined }>();

const DEGRADES = [
  "radial-gradient(circle at 68% 30%, #FFD493 0 12%, rgba(255,212,147,0) 12.6%), linear-gradient(172deg, #11143A 0%, #2B2364 46%, #66387A 70%, #D9824F 100%)",
  "radial-gradient(circle at 50% 80%, #FFE1A8 0 13%, rgba(255,225,168,0) 13.6%), linear-gradient(180deg, #0E1030 0%, #3B2A6B 42%, #C0607A 74%, #F6B26B 100%)",
  "radial-gradient(circle at 30% 30%, #B9F1E4 0 10%, rgba(185,241,228,0) 40%), linear-gradient(150deg, #0F2A2A 0%, #1F5C5A 60%, #6FB3A2 100%)",
  "radial-gradient(circle at 72% 24%, #FFE7C2 0 9%, rgba(255,231,194,0) 30%), linear-gradient(200deg, #2A0F2E 0%, #6B2A5C 50%, #F08A5D 100%)",
  "linear-gradient(140deg, #FFC47E 0%, #F08A5D 55%, #9B6FD6 100%)",
  "radial-gradient(circle at 40% 70%, #C9D6FF 0 8%, rgba(201,214,255,0) 35%), linear-gradient(165deg, #0B1026 0%, #233A7A 55%, #7A8FE0 100%)",
] as const;

const fond = computed(() => {
  if (props.url !== undefined && props.url !== null)
    return `center / cover no-repeat url("${props.url}")`;
  let somme = 0;
  for (const caractere of props.graine)
    somme = (somme * 31 + (caractere.codePointAt(0) ?? 0)) >>> 0;
  return DEGRADES[somme % DEGRADES.length];
});
</script>

<template>
  <span aria-hidden="true" class="block shrink-0" :style="{ background: fond }" />
</template>
