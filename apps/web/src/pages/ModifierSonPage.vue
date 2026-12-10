<script setup lang="ts">
import { useRouter } from "vue-router";

import { PanneauPartages } from "@/features/partages";
import { EditionSon } from "@/features/sons";

defineProps<{ id: string }>();
const routeur = useRouter();
</script>

<template>
  <EditionSon :id="id" @supprime="routeur.push('/sons')">
    <template #partages="{ sonId, titre, pret }">
      <PanneauPartages :cible="{ type: 'son', id: sonId }" :titre="titre" :pret="pret" />
    </template>
  </EditionSon>
</template>
