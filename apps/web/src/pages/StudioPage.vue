<script setup lang="ts">
import { useMonCompte } from "@/features/compte";
import { AccueilStudio } from "@/features/projets";

const compte = useMonCompte();
</script>

<template>
  <AccueilStudio :prenom="compte.data.value?.prenom" />
</template>
