<script setup lang="ts">
import { TableauProjet } from "@/features/projets";

defineProps<{ id: string }>();
</script>

<template>
  <TableauProjet :projet-id="id" />
</template>
