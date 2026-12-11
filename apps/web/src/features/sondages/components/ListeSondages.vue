<script setup lang="ts">
import { nextTick, ref } from "vue";

import { useSondages } from "../api/requetes";

import CarteSondage from "./CarteSondage.vue";
import NouveauSondage from "./NouveauSondage.vue";

import type { FiltreSondages } from "../types";

/** Écran 14 : les sondages de l'artiste, ouverts puis clos, et « Nouveau sondage ». */
const filtre = ref<FiltreSondages>("tous");
const sondages = useSondages(filtre);
const totaux = {
  tous: useSondages("tous"),
  ouvert: useSondages("ouvert"),
  clos: useSondages("clos"),
};

const FILTRES = [
  { valeur: "tous", libelle: "Tous" },
  { valeur: "ouvert", libelle: "Ouverts" },
  { valeur: "clos", libelle: "Clos" },
] as const;

async function surCreation(id: string): Promise<void> {
  filtre.value = "tous";
  await sondages.refetch();
  await nextTick();
  document.getElementById(`titre-${id}`)?.focus();
}
</script>

<template>
  <section class="flex flex-col gap-6" aria-labelledby="titre-sondages">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1
          id="titre-sondages"
          class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]"
        >
          Sondages
        </h1>
        <p class="mt-1 mb-0 text-[15px] text-foreground-2">
          Fais voter tes proches entre des versions ou des extraits de tes sons.
        </p>
      </div>
      <NouveauSondage @cree="surCreation" />
    </header>

    <div role="group" aria-label="Filtrer les sondages" class="flex flex-wrap gap-2">
      <button
        v-for="choix in FILTRES"
        :key="choix.valeur"
        type="button"
        :aria-pressed="filtre === choix.valeur"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-[22px] border px-4 text-sm font-bold"
        :class="
          filtre === choix.valeur
            ? 'border-primary bg-primary-soft text-primary-text'
            : 'border-input bg-muted text-foreground hover:bg-muted-2'
        "
        @click="filtre = choix.valeur"
      >
        {{ choix.libelle }}
        <span class="tabular-nums opacity-70">
          {{ totaux[choix.valeur].data.value?.pagination.total ?? "" }}
        </span>
      </button>
    </div>

    <p v-if="sondages.isPending.value" role="status" class="m-0 text-foreground-2">
      Chargement des sondages…
    </p>
    <p v-else-if="sondages.isError.value" role="alert" class="m-0 text-primary-text">
      {{ sondages.error.value?.message }}
    </p>
    <p
      v-else-if="sondages.data.value?.elements.length === 0"
      class="m-0 rounded-2xl border border-dashed border-input bg-card p-4 text-sm text-foreground-2"
    >
      {{
        filtre === "tous"
          ? "Aucun sondage pour l’instant. Crée le premier, puis joins-le à un lien de partage."
          : "Aucun sondage dans ce filtre."
      }}
    </p>
    <ul v-else class="m-0 flex list-none flex-col gap-4 p-0">
      <li v-for="resume in sondages.data.value?.elements" :key="resume.id">
        <CarteSondage :resume="resume" />
      </li>
    </ul>
  </section>
</template>
