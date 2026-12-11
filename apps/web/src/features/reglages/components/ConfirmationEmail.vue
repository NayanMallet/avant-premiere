<script setup lang="ts">
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";

import { ProblemeApi } from "@/shared/api/probleme";
import { Button } from "@/shared/ui/button";

import { useConfirmerEmail } from "../api/requetes";

/** Ligne 10 : le lien reçu à la nouvelle adresse, ouvert avec ou sans session. */
const props = defineProps<{ jeton: string }>();
const confirmer = useConfirmerEmail();
const etat = ref<"en-cours" | "fait" | "echec">("en-cours");
const echec = ref("");

onMounted(async () => {
  try {
    await confirmer.mutateAsync(props.jeton);
    etat.value = "fait";
  } catch (erreur) {
    const slug = erreur instanceof ProblemeApi ? erreur.slug : "";
    echec.value =
      slug === "lien-expire" || slug === "ressource-introuvable"
        ? "Ce lien a expiré ou a déjà servi. Refais la demande depuis tes réglages : il reste valable 15 minutes."
        : erreur instanceof Error
          ? erreur.message
          : "La confirmation n’a pas abouti.";
    etat.value = "echec";
  }
});
</script>

<template>
  <template v-if="etat === 'en-cours'">
    <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
      Confirmation en cours…
    </h1>
    <p role="status" class="m-0 text-[15px] text-foreground-2">On vérifie ton lien.</p>
  </template>
  <template v-else-if="etat === 'fait'">
    <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">Adresse confirmée</h1>
    <p role="status" class="m-0 text-[15px] text-foreground-2">
      Tu te connectes désormais avec ta nouvelle adresse e-mail.
    </p>
    <Button as-child><RouterLink to="/reglages">Retour aux réglages</RouterLink></Button>
  </template>
  <template v-else>
    <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">Lien indisponible</h1>
    <p role="alert" class="m-0 text-[15px] leading-[22px] text-foreground-2">{{ echec }}</p>
    <Button as-child><RouterLink to="/reglages">Ouvrir mes réglages</RouterLink></Button>
  </template>
</template>
