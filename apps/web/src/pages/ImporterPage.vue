<script setup lang="ts">
import { useRouter } from "vue-router";

import { ImportFichiers } from "@/features/sons";

const routeur = useRouter();

async function continuer(sonIds: string[]): Promise<void> {
  await routeur.push({ path: "/importer/infos", query: { sons: sonIds.join(",") } });
}
</script>

<template>
  <ImportFichiers @continuer="continuer" />
</template>
