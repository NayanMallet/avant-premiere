<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { RouterLink } from "vue-router";

import { annoncer } from "@/shared/ui/annonce";
import AppLogo from "@/shared/ui/AppLogo.vue";
import BoutonTheme from "@/shared/ui/BoutonTheme.vue";
import { Button } from "@/shared/ui/button";

import FormulaireConnexion from "./FormulaireConnexion.vue";
import FormulaireInscription from "./FormulaireInscription.vue";
import FormulaireLienConnexion from "./FormulaireLienConnexion.vue";

import type { VueConnexion } from "../types";

const props = defineProps<{ vueInitiale?: VueConnexion; suite?: string }>();
const emit = defineEmits<{ connecte: [] }>();

interface Termine {
  readonly titre: string;
  readonly texte: string;
  readonly versStudio: boolean;
}

const vue = ref<VueConnexion | "termine">(props.vueInitiale ?? "connexion");
const termine = ref<Termine>();
const emailPourLien = ref("");
const blocTermine = ref<HTMLElement | null>(null);

const titres: Record<VueConnexion | "termine", string> = {
  connexion: "Connexion",
  inscription: "Crée ton compte d’artiste",
  lien: "Mot de passe oublié",
  termine: "",
};
const titre = computed(() =>
  vue.value === "termine" ? (termine.value?.titre ?? "") : titres[vue.value],
);
const onglets = [
  { vue: "connexion", libelle: "Se connecter" },
  { vue: "inscription", libelle: "Créer un compte" },
] as const;

async function terminer(etat: Termine): Promise<void> {
  termine.value = etat;
  vue.value = "termine";
  annoncer(`${etat.titre} ${etat.texte}`);
  await nextTick();
  blocTermine.value?.focus();
}

function demanderLien(email: string): void {
  emailPourLien.value = email;
  vue.value = "lien";
}
</script>

<template>
  <div class="flex w-full max-w-[420px] flex-col gap-5">
    <div class="hidden max-[760px]:flex"><AppLogo class="h-10" /></div>

    <div class="flex items-start justify-between gap-3">
      <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">{{ titre }}</h1>
      <BoutonTheme class="-mt-1 -mr-2" />
    </div>

    <div
      v-if="vue === 'connexion' || vue === 'inscription'"
      role="group"
      aria-label="Choisir"
      class="grid grid-cols-2 gap-1 rounded-[26px] bg-muted p-1"
    >
      <button
        v-for="onglet in onglets"
        :key="onglet.vue"
        type="button"
        :aria-pressed="vue === onglet.vue"
        class="min-h-11 rounded-[22px] border-0 text-[15px] font-bold"
        :class="
          vue === onglet.vue
            ? 'bg-inverse text-inverse-foreground'
            : 'bg-transparent text-foreground-2'
        "
        @click="vue = onglet.vue"
      >
        {{ onglet.libelle }}
      </button>
    </div>

    <FormulaireConnexion
      v-if="vue === 'connexion'"
      @connecte="emit('connecte')"
      @oubli="demanderLien"
    />
    <FormulaireInscription
      v-else-if="vue === 'inscription'"
      @inscrit="
        terminer({
          titre: 'Compte créé.',
          texte: 'Ton studio t’attend : importe ton premier son.',
          versStudio: true,
        })
      "
    />
    <FormulaireLienConnexion
      v-else-if="vue === 'lien'"
      :email-initial="emailPourLien"
      @retour="vue = 'connexion'"
      @envoye="
        (email) =>
          terminer({
            titre: 'Lien envoyé.',
            texte: `Si un compte existe pour ${email}, tu recevras un lien de connexion valable 15 minutes.`,
            versStudio: false,
          })
      "
    />
    <div
      v-else-if="termine"
      ref="blocTermine"
      tabindex="-1"
      class="flex flex-col gap-3 rounded-[18px] border border-success-line bg-success-soft p-[18px] outline-none"
    >
      <p class="m-0 text-[17px] leading-6 font-extrabold">{{ termine.titre }}</p>
      <p class="m-0 text-[15px] leading-[22px] text-foreground-2">{{ termine.texte }}</p>
      <Button v-if="termine.versStudio" as-child>
        <RouterLink :to="props.suite ?? '/studio'">Aller au tableau de bord</RouterLink>
      </Button>
      <Button variante="secondaire" type="button" @click="vue = 'connexion'"
        >Revenir à la connexion</Button
      >
    </div>

    <div class="flex items-start gap-3 rounded-[18px] border border-border bg-card p-4">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="shrink-0 text-primary-text"
      >
        <path
          d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"
        />
      </svg>
      <p class="m-0 text-[15px] leading-[22px]">
        <strong class="font-extrabold"
          >Tu as reçu un lien ? Pas besoin de compte pour écouter.</strong
        >
        <span class="text-foreground-2">
          Ouvre simplement le lien de partage reçu de l’artiste.</span
        >
      </p>
    </div>
  </div>
</template>
