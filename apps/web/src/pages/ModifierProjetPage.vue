<script setup lang="ts">
import { FormulaireProjet } from "@/features/projets";

defineProps<{ id: string }>();
</script>

<template>
  <FormulaireProjet :projet-id="id" />
</template>
