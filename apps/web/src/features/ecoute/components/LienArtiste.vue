<script setup lang="ts">
import { RouterLink } from "vue-router";

/**
 * Le nom de l'artiste d'un partage, lien vers sa page publique (écran 11) :
 * le proche y trouve les sons déjà publiés. Les inédits n'y sont jamais.
 */
defineProps<{ artiste: { readonly slug: string; readonly nomScene: string } }>();
</script>

<template>
  <RouterLink
    :to="`/a/${artiste.slug}`"
    class="font-bold text-inherit underline decoration-transparent underline-offset-4 hover:decoration-current focus-visible:decoration-current"
    :title="`Voir la page de ${artiste.nomScene}`"
    >{{ artiste.nomScene }}</RouterLink
  >
</template>
