<script setup lang="ts">
import { StatistiquesSon } from "@/features/statistiques";

defineProps<{ id: string }>();
</script>

<template>
  <StatistiquesSon :son-id="id" />
</template>
