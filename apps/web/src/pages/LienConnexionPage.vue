<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";

import { useUtiliserLienConnexion } from "@/features/compte";
import { ProblemeApi } from "@/shared/api/probleme";
import AppLogo from "@/shared/ui/AppLogo.vue";
import { Button } from "@/shared/ui/button";

const props = defineProps<{ jeton: string }>();
const routeur = useRouter();
const utiliser = useUtiliserLienConnexion();
const echec = ref<string>();

onMounted(async () => {
  try {
    await utiliser.mutateAsync(props.jeton);
    await routeur.replace("/studio");
  } catch (erreur) {
    const slug = erreur instanceof ProblemeApi ? erreur.slug : "";
    echec.value =
      slug === "lien-expire" || slug === "ressource-introuvable"
        ? "Ce lien a expiré ou a déjà servi. Demande-en un nouveau : il reste valable 15 minutes."
        : erreur instanceof Error
          ? erreur.message
          : "La connexion n’a pas abouti.";
  }
});
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-5 px-5 py-10">
    <AppLogo class="h-10" />
    <template v-if="echec === undefined">
      <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
        Connexion en cours…
      </h1>
      <p role="status" class="m-0 text-[15px] text-foreground-2">On vérifie ton lien.</p>
    </template>
    <template v-else>
      <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
        Lien indisponible
      </h1>
      <p role="alert" class="m-0 text-[15px] leading-[22px] text-foreground-2">{{ echec }}</p>
      <Button as-child>
        <RouterLink :to="{ path: '/connexion', query: { vue: 'lien' } }"
          >Recevoir un nouveau lien</RouterLink
        >
      </Button>
    </template>
  </main>
</template>
