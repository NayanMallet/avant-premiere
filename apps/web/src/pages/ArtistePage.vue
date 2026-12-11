<script setup lang="ts">
import { PageArtiste, useArtiste, useSonsArtiste } from "@/features/artistes";
import Logo from "@/shared/ui/Logo.vue";

/** Écran 11 côté public : la page d'un artiste, ouverte sans compte. */
const props = defineProps<{ slug: string }>();
const artiste = useArtiste(() => props.slug);
const sons = useSonsArtiste(() => props.slug);
</script>

<template>
  <div class="mx-auto flex max-w-5xl flex-col gap-5 px-6 py-6">
    <header><Logo /></header>
    <main id="contenu" tabindex="-1" class="flex flex-col gap-5">
      <h1 class="sr-only">Page d’artiste</h1>
      <p v-if="artiste.isPending.value" class="m-0 text-muted-foreground">Chargement…</p>
      <div v-else-if="artiste.isError.value" role="alert" class="flex flex-col gap-2">
        <p class="m-0 text-xl font-extrabold">Cette page n’existe pas.</p>
        <p class="m-0 text-muted-foreground">L’adresse a peut-être changé.</p>
      </div>
      <PageArtiste
        v-else-if="artiste.data.value"
        :artiste="artiste.data.value"
        :sons="sons.data.value?.elements ?? []"
        point-de-vue="visiteur"
      />
    </main>
  </div>
</template>
