<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { useEcouterDansLeStudio } from "@/shared/lecture/ecouter";
import { formaterPosition } from "@/shared/lib/temps";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { ajoute, chiffresDuSon, estNouveau, placeDuSon } from "../bibliotheque";
import { LIBELLES_VISIBILITE } from "../format";

import BadgeStatut from "./BadgeStatut.vue";

import type { SonResume } from "../types";

/** Écran 6 : la carte d'un son, ses chiffres et ses actions, sans forme d'onde. */
const props = defineProps<{ son: SonResume; maintenant: Date }>();

const ajouteLe = computed(() => new Date(props.son.creeLe));
const pret = computed(() => props.son.statut === "pret");
const ecouter = useEcouterDansLeStudio();
const erreur = ref<string>();

async function jouer(): Promise<void> {
  erreur.value = undefined;
  try {
    await ecouter(props.son.id, { projet: props.son.apercu.projet?.titre });
  } catch (probleme) {
    erreur.value = probleme instanceof Error ? probleme.message : "Lecture impossible.";
  }
}

const BOUTON =
  "inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2";
</script>

<template>
  <article
    :aria-labelledby="`son-${son.id}`"
    class="flex gap-5 rounded-[20px] border bg-card p-4"
    :class="son.versions > 1 ? 'border-primary/40' : 'border-border'"
  >
    <Pochette
      :graine="son.id"
      :url="son.pochetteUrl"
      class="hidden size-36 shrink-0 rounded-[14px] shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)] sm:block"
    />
    <div class="flex min-w-0 flex-auto flex-col gap-2.5">
      <div class="flex items-start gap-3">
        <button
          type="button"
          class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:brightness-105 disabled:opacity-50"
          :disabled="!pret"
          :aria-label="`Écouter « ${son.titre} »`"
          @click="jouer"
        >
          <Icone nom="lecture" :taille="18" />
        </button>
        <div class="min-w-0 flex-auto">
          <p class="m-0 text-[13px] leading-[18px] text-muted-foreground">
            <span class="font-bold text-primary-text">Son</span>
            · {{ placeDuSon(son) }}
            <span v-if="son.dureeMs !== null"> · {{ formaterPosition(son.dureeMs) }}</span>
          </p>
          <h3
            :id="`son-${son.id}`"
            class="m-0 truncate text-[19px] leading-6 font-extrabold tracking-[-0.02em]"
          >
            {{ son.titre }}
          </h3>
        </div>
        <div class="flex shrink-0 flex-col items-end gap-1.5">
          <p class="m-0 text-xs text-muted-foreground">{{ ajoute(ajouteLe, maintenant) }}</p>
          <p class="m-0 flex flex-wrap justify-end gap-1.5">
            <span
              v-if="estNouveau(ajouteLe, maintenant)"
              class="inline-flex h-[22px] items-center rounded-[11px] bg-success-soft px-2 text-[11px] font-extrabold text-success-text"
              >Nouveau</span
            >
            <BadgeStatut v-if="!pret" :statut="son.statut" />
            <span
              v-if="son.versions > 1"
              class="inline-flex h-[22px] items-center rounded-[11px] bg-primary-soft px-2 text-[11px] font-extrabold text-primary-text"
              >{{ son.versions }} versions</span
            >
            <span
              class="inline-flex h-[22px] items-center gap-1 rounded-[11px] bg-muted-2 px-2 text-[11px] font-bold text-foreground-2"
            >
              <Icone v-if="son.visibilite === 'privee'" nom="cadenas" :taille="11" />
              {{ LIBELLES_VISIBILITE[son.visibilite].libelle }}</span
            >
          </p>
        </div>
      </div>

      <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <ul
          class="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px] text-muted-foreground"
          :aria-label="`Chiffres de « ${son.titre} »`"
        >
          <li v-for="chiffre in chiffresDuSon(son)" :key="chiffre">{{ chiffre }}</li>
        </ul>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            :to="{ path: '/partages', query: { son: son.id } }"
            :aria-label="`Partager « ${son.titre} »`"
            :class="BOUTON"
          >
            <Icone nom="lien" :taille="16" />
            Partager
          </RouterLink>
          <RouterLink
            :to="`/sons/${son.id}`"
            :aria-label="`Modifier « ${son.titre} »`"
            :class="BOUTON"
          >
            <Icone nom="modifier" :taille="16" />
            Modifier
          </RouterLink>
          <RouterLink
            :to="`/sons/${son.id}/statistiques`"
            :aria-label="`Statistiques de « ${son.titre} »`"
            :class="BOUTON"
          >
            <Icone nom="statistiques" :taille="16" />
            <span class="sr-only sm:not-sr-only">Statistiques</span>
          </RouterLink>
        </div>
      </div>
    </div>
  </article>
</template>
