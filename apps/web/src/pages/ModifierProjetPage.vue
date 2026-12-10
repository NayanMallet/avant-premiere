<script setup lang="ts">
import { FormulaireProjet, SupprimerProjet } from "@/features/projets";

defineProps<{ id: string }>();
</script>

<template>
  <div class="flex flex-col gap-8">
    <FormulaireProjet :projet-id="id" />
    <SupprimerProjet :projet-id="id" />
  </div>
</template>
