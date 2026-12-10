<script setup lang="ts">
import { PanneauPartages } from "@/features/partages";
import { TableauProjet } from "@/features/projets";

defineProps<{ id: string }>();
</script>

<template>
  <TableauProjet :projet-id="id">
    <template #partages="{ projetId, titre, pret }">
      <PanneauPartages :cible="{ type: 'projet', id: projetId }" :titre="titre" :pret="pret" />
    </template>
  </TableauProjet>
</template>
