<script setup lang="ts">
import { ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";

import { useChangerIdentite } from "../api/requetes";

import type { SuiviPartage } from "../types";

/**
 * Écran 5, en haut : comment l'artiste voit les écoutes de ce proche, sous
 * son prénom ou en anonyme, et « Changer » (R15 : l'anonymat seulement si le
 * lien le permet).
 */
const props = defineProps<{
  jeton: string;
  suivi: SuiviPartage;
  anonymatAutorise: boolean;
}>();

const changer = useChangerIdentite(() => props.jeton);
const ouvert = ref(false);
const choix = ref<"prenom" | "anonyme">(props.suivi.anonyme === true ? "anonyme" : "prenom");
const prenom = ref(props.suivi.prenom ?? "");
const erreur = ref<string>();

async function enregistrer(): Promise<void> {
  erreur.value = undefined;
  const nom = prenom.value.trim();
  if (choix.value === "prenom" && nom === "") {
    erreur.value = "Indique ton prénom, ou choisis l’anonymat.";
    return;
  }
  try {
    await changer.mutateAsync(
      choix.value === "anonyme" ? { anonyme: true } : { prenom: nom, anonyme: false },
    );
    ouvert.value = false;
    annoncer(
      choix.value === "anonyme" ? "Tu écoutes en anonyme." : `Tu écoutes en tant que ${nom}.`,
    );
  } catch (probleme) {
    erreur.value = probleme instanceof ProblemeApi ? probleme.message : "Le changement a échoué.";
  }
}
</script>

<template>
  <section
    aria-label="Comment l’artiste te voit"
    class="flex flex-col gap-3 rounded-[18px] border border-border bg-card px-4 py-3"
  >
    <div class="flex items-center gap-3">
      <Icone nom="oeil" class="shrink-0 text-foreground-2" />
      <p class="m-0 flex-auto text-sm leading-5 text-foreground-2">
        Tes écoutes sont partagées avec l’artiste :
        <strong class="text-foreground">{{
          suivi.anonyme === true ? "en anonyme" : "sous ton prénom"
        }}</strong>
      </p>
      <Button
        v-if="!ouvert"
        variante="secondaire"
        type="button"
        :aria-expanded="false"
        aria-label="Changer comment l’artiste te voit"
        @click="ouvert = true"
      >
        Changer
      </Button>
    </div>
    <form v-if="ouvert" class="flex flex-col gap-3" novalidate @submit.prevent="enregistrer">
      <fieldset class="m-0 flex flex-wrap gap-2 border-0 p-0">
        <legend class="sr-only">Comment apparaître</legend>
        <label
          class="relative flex min-h-11 cursor-pointer items-center rounded-[22px] border border-input px-4 text-sm font-bold has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-ring"
        >
          <input
            v-model="choix"
            type="radio"
            value="prenom"
            class="absolute inset-0 cursor-pointer opacity-0"
          />
          Sous ton prénom
        </label>
        <label
          v-if="anonymatAutorise"
          class="relative flex min-h-11 cursor-pointer items-center rounded-[22px] border border-input px-4 text-sm font-bold has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-ring"
        >
          <input
            v-model="choix"
            type="radio"
            value="anonyme"
            class="absolute inset-0 cursor-pointer opacity-0"
          />
          En anonyme
        </label>
      </fieldset>
      <div v-if="choix === 'prenom'" class="flex flex-col gap-1.5">
        <label for="prenom-bandeau" class="text-[13px] font-bold text-foreground-2"
          >Ton prénom</label
        >
        <input
          id="prenom-bandeau"
          v-model="prenom"
          autocomplete="given-name"
          maxlength="50"
          class="min-h-11 rounded-xl border border-input bg-background px-3 text-[15px]"
        />
      </div>
      <p v-if="erreur" role="alert" class="m-0 text-[13px] text-primary-text">{{ erreur }}</p>
      <div class="flex gap-2">
        <Button type="submit" :disabled="changer.isPending.value">Enregistrer</Button>
        <Button variante="secondaire" type="button" @click="ouvert = false">Annuler</Button>
      </div>
    </form>
  </section>
</template>
