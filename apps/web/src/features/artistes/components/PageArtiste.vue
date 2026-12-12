<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { dateSortie, hote, joursAvant } from "../format";

import CoulissesProfil from "./CoulissesProfil.vue";
import PartageAvecProches from "./PartageAvecProches.vue";
import PartageAvecToi from "./PartageAvecToi.vue";
import SonsPublies from "./SonsPublies.vue";

import type { Artiste, PointDeVue, SonPublic } from "../types";

/**
 * Écran 11 : la page d'un artiste. Vue par l'artiste lui-même, elle porte les
 * boutons d'édition ; vue par un visiteur, elle rappelle que l'écoute passe
 * par un lien de partage (les inédits ne sont jamais publics).
 */
const props = defineProps<{
  artiste: Artiste;
  sons: readonly SonPublic[];
  pointDeVue: PointDeVue;
  /** Le jeton du lien d'où vient l'invité (écart M7g), pour l'y ramener. */
  jeton?: string | undefined;
}>();
const emit = defineEmits<{ modifier: [] }>();

const initiale = computed(() => props.artiste.nomScene.charAt(0).toUpperCase());
const details = computed(() =>
  [props.artiste.ville, props.artiste.genres.join(", ")].filter(Boolean).join(" · "),
);
const sortie = computed(() => props.artiste.prochaineSortie ?? null);
const jours = computed(() => (sortie.value === null ? 0 : joursAvant(sortie.value.sortieLe)));
const moi = computed(() => props.pointDeVue === "moi");
</script>

<template>
  <div class="flex flex-col gap-5">
    <article
      aria-labelledby="nom-artiste"
      class="overflow-hidden rounded-3xl border border-border bg-card"
    >
      <div
        class="relative h-[220px] bg-[linear-gradient(135deg,#2A1B4A_0%,#6B3A6B_50%,#E0915A_100%)] bg-cover bg-center"
        :style="artiste.banniereUrl ? { backgroundImage: `url(${artiste.banniereUrl})` } : {}"
      >
        <button
          v-if="moi"
          type="button"
          aria-haspopup="dialog"
          class="absolute top-4 right-4 min-h-11 rounded-[22px] border border-white/30 bg-[rgb(10_10_16/0.55)] px-4 text-sm font-bold text-white backdrop-blur-md"
          @click="emit('modifier')"
        >
          Changer la bannière
        </button>
      </div>
      <div class="relative -mt-[66px] flex flex-wrap items-end gap-x-6 gap-y-4 px-7">
        <img
          v-if="artiste.photoUrl"
          :src="artiste.photoUrl"
          alt=""
          class="size-[132px] shrink-0 rounded-full border-4 border-background object-cover"
        />
        <span
          v-else
          aria-hidden="true"
          class="flex size-[132px] shrink-0 items-center justify-center rounded-full border-4 border-background bg-[linear-gradient(140deg,#FFC47E,#9B6FD6)] text-[52px] font-extrabold text-[#1A1206]"
        >
          {{ initiale }}
        </span>
        <div class="min-w-0 flex-[1_1_300px] pb-1.5">
          <h2 id="nom-artiste" class="m-0 text-[34px] leading-10 font-extrabold tracking-tight">
            {{ artiste.nomScene }}
          </h2>
          <p v-if="details" class="m-0 mt-0.5 text-[15px] text-foreground-2">{{ details }}</p>
        </div>
        <CoulissesProfil v-if="moi" />
      </div>
      <div class="flex flex-col gap-3.5 px-7 pt-4.5 pb-6.5">
        <p v-if="artiste.bio" class="m-0 max-w-[720px] text-base whitespace-pre-line">
          {{ artiste.bio }}
        </p>
        <ul aria-label="Liens de l’artiste" class="m-0 flex list-none flex-wrap gap-2 p-0">
          <li>
            <span
              class="inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground-2"
            >
              <Icone nom="lien" :taille="14" />
              avant-premiere/a/{{ artiste.slug }}
            </span>
          </li>
          <li v-for="lien in artiste.liens" :key="lien.url">
            <a
              :href="lien.url"
              rel="noopener noreferrer me"
              target="_blank"
              class="inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2"
            >
              {{ lien.libelle }}
              <span class="font-medium text-muted-foreground">{{ hote(lien.url) }}</span>
              <Icone nom="externe" :taille="14" />
              <span class="sr-only">(nouvel onglet)</span>
            </a>
          </li>
        </ul>
      </div>
    </article>

    <div class="grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] items-start gap-5">
      <section
        aria-labelledby="titre-sortie"
        class="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titre-sortie" class="m-0 text-xl font-extrabold">Prochaine sortie</h2>
          <span
            v-if="moi"
            class="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted-2 px-3 text-xs font-bold text-foreground-2"
          >
            <Icone nom="monde" :taille="12" /> Visible par tout le monde
          </span>
        </div>
        <div v-if="sortie" class="flex items-center gap-4.5">
          <Pochette
            :graine="sortie.projetId"
            :url="sortie.pochetteUrl"
            class="size-[120px] shrink-0 rounded-[14px]"
          />
          <div class="min-w-0">
            <p class="m-0 font-display text-2xl font-extrabold tracking-tight">
              {{ sortie.titre }}
            </p>
            <p class="m-0 mt-0.5 text-sm text-foreground-2">
              Sortie le {{ dateSortie(sortie.sortieLe) }}
            </p>
            <p class="m-0 mt-2 text-[28px] font-extrabold text-primary-text tabular-nums">
              <span aria-hidden="true">J−{{ jours }}</span>
              <span class="sr-only">Dans {{ jours }} jours</span>
            </p>
          </div>
        </div>
        <p v-else class="m-0 text-muted-foreground">Aucune sortie annoncée pour l’instant.</p>
        <RouterLink
          v-if="moi && sortie"
          :to="`/projets/${sortie.projetId}`"
          class="inline-flex min-h-11 items-center self-start rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2"
        >
          Gérer le projet
        </RouterLink>
      </section>

      <PartageAvecProches v-if="moi" />
      <PartageAvecToi
        v-else-if="artiste.partageAvecToi && jeton"
        :partage="artiste.partageAvecToi"
        :jeton="jeton"
        :nom-scene="artiste.nomScene"
      />

      <section
        aria-labelledby="titre-sons-publics"
        class="flex flex-col gap-3.5 rounded-[22px] border border-border bg-card p-5"
      >
        <h2 id="titre-sons-publics" class="m-0 text-xl font-extrabold">Sons publiés</h2>
        <div
          v-if="!moi && !artiste.partageAvecToi"
          class="flex items-start gap-3.5 rounded-2xl bg-muted p-4"
        >
          <span class="shrink-0 text-primary-text"><Icone nom="cadenas" :taille="22" /></span>
          <p class="m-0 text-[15px] text-foreground-2">
            Les inédits de {{ artiste.nomScene }} s’écoutent en privé avant leur sortie. Si tu as
            reçu un lien de partage, ouvre-le pour écouter et donner ton avis.
          </p>
        </div>
        <SonsPublies v-if="sons.length > 0" :sons="sons" />
        <p v-else class="m-0 text-muted-foreground">
          {{
            moi
              ? "Aucun son public : tes sons restent privés tant que tu ne les publies pas."
              : "Aucun son publié pour l’instant."
          }}
        </p>
      </section>
    </div>
  </div>
</template>
