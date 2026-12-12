<script setup lang="ts">
import { useRouter } from "vue-router";

import { PageArtiste, useArtiste, useSonsArtiste } from "@/features/artistes";
import AppLogo from "@/shared/ui/AppLogo.vue";

/** Écran 11 côté public : la page d'un artiste, ouverte sans compte. */
const props = defineProps<{ slug: string }>();
/** Venu du nom de l'artiste dans un partage : le jeton est dans l'état de l'historique (M7g). */
const etat: unknown = useRouter().options.history.state;
const jeton =
  typeof etat === "object" && etat !== null && "jeton" in etat && typeof etat.jeton === "string"
    ? etat.jeton
    : undefined;
const artiste = useArtiste(() => props.slug, jeton);
const sons = useSonsArtiste(() => props.slug);
</script>

<template>
  <div class="mx-auto flex max-w-5xl flex-col gap-5 px-6 py-6">
    <header><AppLogo class="h-8" /></header>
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
        :jeton="jeton"
      />
    </main>
  </div>
</template>
