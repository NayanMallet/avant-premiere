<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import { Input } from "@/shared/ui/input";

import { useDemanderNouveauLien } from "../api/requetes";

import type { SlugIndisponible } from "../types";

/** Écran 13 : un lien expiré, désactivé ou épuisé ; on peut demander un nouveau lien. */
const props = defineProps<{ jeton: string; slug: SlugIndisponible; nomScene: string }>();

const demander = useDemanderNouveauLien(() => props.jeton);
const ouvert = ref(false);
const envoye = ref(false);
const prenom = ref("");
const email = ref("");
const erreurs = ref<Record<string, string>>({});
const erreur = ref<string>();

const textes = computed(() => {
  const nom = props.nomScene;
  switch (props.slug) {
    case "partage-expire": {
      return {
        titre: "Ce lien a expiré",
        texte: `Ce lien de partage n’est plus valable. ${nom} peut t’en envoyer un nouveau.`,
      };
    }
    case "partage-revoque": {
      return {
        titre: `${nom} a désactivé ce lien`,
        texte:
          "Ce lien de partage ne donne plus accès au son. Tes commentaires et ton vote restent enregistrés.",
      };
    }
    case "ecoutes-max-atteint": {
      return {
        titre: "Toutes les écoutes ont été utilisées",
        texte:
          "Ce lien de partage a servi toutes ses écoutes. Pour réécouter, demande un nouveau lien.",
      };
    }
  }
});

async function envoyer(): Promise<void> {
  erreur.value = undefined;
  erreurs.value = {};
  try {
    await demander.mutateAsync({ prenom: prenom.value.trim(), email: email.value.trim() });
    envoye.value = true;
    ouvert.value = false;
  } catch (probleme) {
    if (probleme instanceof ProblemeApi && Object.keys(probleme.champs).length > 0) {
      erreurs.value = { ...probleme.champs };
    } else {
      erreur.value = probleme instanceof Error ? probleme.message : "L’envoi a échoué.";
    }
  }
}
</script>

<template>
  <section class="flex flex-col gap-5" aria-labelledby="titre-indisponible">
    <h1
      id="titre-indisponible"
      class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]"
    >
      {{ textes.titre }}
    </h1>
    <p class="m-0 text-[15px] leading-[22px] text-foreground-2">{{ textes.texte }}</p>

    <p v-if="envoye" role="status" class="m-0 rounded-2xl bg-success-soft p-4 text-sm">
      Demande envoyée. {{ nomScene }} verra ton prénom et ton adresse, et pourra t’envoyer un
      nouveau lien.
    </p>

    <div v-else-if="!ouvert">
      <Button type="button" @click="ouvert = true">Demander un nouveau lien</Button>
    </div>

    <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="envoyer">
      <h2 class="m-0 text-lg font-extrabold">Demander un nouveau lien à {{ nomScene }}</h2>
      <ChampFormulaire
        id="demande-prenom"
        etiquette="Ton prénom"
        :aide="`${nomScene} verra ce prénom avec ta demande.`"
        :erreur="erreurs.prenom"
      >
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="prenom" autocomplete="given-name" maxlength="50" />
        </template>
      </ChampFormulaire>
      <ChampFormulaire
        id="demande-email"
        etiquette="Ton e-mail, pour recevoir le lien"
        aide="Il ne sert qu’à t’envoyer le nouveau lien."
        :erreur="erreurs.email"
      >
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="email" type="email" autocomplete="email" />
        </template>
      </ChampFormulaire>
      <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
      <div class="flex flex-wrap gap-2">
        <Button variante="secondaire" type="button" @click="ouvert = false">Annuler</Button>
        <Button type="submit" :disabled="demander.isPending.value">Envoyer la demande</Button>
      </div>
    </form>
  </section>
</template>
