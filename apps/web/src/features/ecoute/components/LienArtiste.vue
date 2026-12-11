<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, useRoute } from "vue-router";

/**
 * Le nom de l'artiste d'un partage, lien vers sa page publique (écran 11) :
 * le proche y trouve les sons déjà publiés, et le rappel de ce lien (vue
 * invitée, écart M7g). Le jeton voyage dans l'état de l'historique, jamais
 * dans l'adresse : elle peut fuir par le Referer ou une copie.
 */
const props = defineProps<{ artiste: { readonly slug: string; readonly nomScene: string } }>();
const route = useRoute();
const cible = computed(() => {
  const { jeton } = route.params;
  return {
    path: `/a/${props.artiste.slug}`,
    ...(typeof jeton === "string" ? { state: { jeton } } : {}),
  };
});
</script>

<template>
  <RouterLink
    :to="cible"
    class="font-bold text-inherit underline decoration-transparent underline-offset-4 hover:decoration-current focus-visible:decoration-current"
    :title="`Voir la page de ${artiste.nomScene}`"
    >{{ artiste.nomScene }}</RouterLink
  >
</template>
