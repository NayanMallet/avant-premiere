<script setup lang="ts">
import { useFormulaire } from "@/shared/lib/formulaire";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import { Input } from "@/shared/ui/input";

import { useDemandeLienConnexion } from "../api/requetes";
import { schemaLienConnexion } from "../schemas";

const props = defineProps<{ emailInitial?: string }>();
const emit = defineEmits<{ retour: []; envoye: [email: string] }>();

const formulaire = useFormulaire(schemaLienConnexion, { email: props.emailInitial ?? "" });
const { valeurs, erreurs, erreurGenerale } = formulaire;
const demande = useDemandeLienConnexion();

async function envoyer(): Promise<void> {
  const donnees = formulaire.valider();
  if (donnees === undefined) {
    annoncer("Vérifie ton adresse e-mail.");
    document.getElementById("lien-email")?.focus();
    return;
  }
  try {
    await demande.mutateAsync(donnees);
    emit("envoye", donnees.email);
  } catch (erreur) {
    formulaire.appliquerProbleme(erreur);
    annoncer(erreurGenerale.value ?? "Vérifie ton adresse e-mail.");
  }
}
</script>

<template>
  <form
    aria-label="Recevoir un lien de connexion"
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent="envoyer"
  >
    <p class="m-0 text-[15px] leading-[22px] text-foreground-2">
      Indique ton adresse : on t’envoie un lien qui te connecte sans mot de passe. Tu pourras en
      choisir un nouveau dans tes réglages.
    </p>
    <ChampFormulaire id="lien-email" etiquette="Adresse e-mail" :erreur="erreurs.email">
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.email" type="email" autocomplete="email" />
      </template>
    </ChampFormulaire>

    <p
      v-if="erreurGenerale"
      role="alert"
      class="m-0 rounded-md bg-primary-soft px-3.5 py-2.5 text-sm text-foreground"
    >
      {{ erreurGenerale }}
    </p>

    <div class="flex gap-2">
      <Button variante="secondaire" type="button" @click="emit('retour')">Retour</Button>
      <Button type="submit" class="flex-1" :disabled="demande.isPending.value"
        >Envoyer le lien</Button
      >
    </div>
  </form>
</template>
