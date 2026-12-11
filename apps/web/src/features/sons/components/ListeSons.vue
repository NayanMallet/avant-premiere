<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";
import { Input } from "@/shared/ui/input";
import Pochette from "@/shared/ui/Pochette.vue";

import { useSons } from "../api/requetes";
import { formaterDuree, LIBELLES_VISIBILITE } from "../format";

import BadgeStatut from "./BadgeStatut.vue";

import type { FiltresSons, TriSons, Visibilite } from "../types";

/** Écran 6 : la bibliothèque de l'artiste, filtrée, cherchée et triée par l'API. */
const FILTRES: readonly { valeur: Visibilite | undefined; libelle: string }[] = [
  { valeur: undefined, libelle: "Tous" },
  { valeur: "privee", libelle: "Privés" },
  { valeur: "publique", libelle: "Publics" },
  { valeur: "programmee", libelle: "Programmés" },
];

const visibilite = ref<Visibilite>();
const recherche = ref("");
const q = ref("");
const tri = ref<TriSons>("-creeLe");
const page = ref(1);

// La recherche part 300 ms après la dernière frappe, et revient en page 1.
let minuterie: ReturnType<typeof setTimeout> | undefined;
watch(recherche, (texte) => {
  clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    q.value = texte.trim();
  }, 300);
});
watch([visibilite, q, tri], () => {
  page.value = 1;
});

const filtres = computed<FiltresSons>(() => ({
  visibilite: visibilite.value,
  q: q.value,
  tri: tri.value,
  page: page.value,
}));
const sons = useSons(filtres);

const elements = computed(() => sons.data.value?.elements ?? []);
const pagination = computed(() => sons.data.value?.pagination);
const pages = computed(() =>
  pagination.value === undefined
    ? 1
    : Math.max(1, Math.ceil(pagination.value.total / pagination.value.limit)),
);
const filtreActif = computed(() => visibilite.value !== undefined || q.value !== "");
</script>

<template>
  <section aria-labelledby="titre-sons" class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h1 id="titre-sons" class="m-0 text-4xl leading-10 font-extrabold tracking-[-0.035em]">
          Sons
        </h1>
        <p class="mt-1.5 mb-0 text-[15px] leading-5 text-muted-foreground">
          Tes sons, du dernier ajouté au plus ancien. Tout reste privé tant que tu ne partages pas.
        </p>
      </div>
      <RouterLink
        to="/importer"
        class="inline-flex min-h-11 items-center rounded-[22px] bg-primary px-5 text-sm font-extrabold text-primary-foreground no-underline hover:brightness-105"
      >
        Importer
      </RouterLink>
    </header>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <fieldset class="m-0 min-w-0 border-0 p-0">
        <legend class="sr-only">Filtrer par visibilité</legend>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="filtre in FILTRES"
            :key="filtre.libelle"
            type="button"
            :aria-pressed="visibilite === filtre.valeur"
            class="min-h-11 rounded-[22px] border px-4 text-sm font-bold"
            :class="
              visibilite === filtre.valeur
                ? 'border-transparent bg-inverse text-inverse-foreground'
                : 'border-input bg-muted text-foreground hover:bg-muted-2'
            "
            @click="visibilite = filtre.valeur"
          >
            {{ filtre.libelle }}
          </button>
        </div>
      </fieldset>
      <div class="flex flex-wrap items-center gap-2">
        <label for="recherche-sons" class="sr-only">Chercher un son</label>
        <Input
          id="recherche-sons"
          v-model="recherche"
          type="search"
          placeholder="Titre ou tag"
          class="h-11 w-56 rounded-[22px]"
        />
        <label for="tri-sons" class="text-[13px] font-semibold text-muted-foreground"
          >Trier par</label
        >
        <select
          id="tri-sons"
          v-model="tri"
          class="h-11 rounded-[22px] border border-input bg-muted px-3.5 text-sm font-bold text-foreground"
        >
          <option value="-creeLe">Ajout le plus récent</option>
          <option value="creeLe">Ajout le plus ancien</option>
          <option value="titre">Nom, de A à Z</option>
        </select>
      </div>
    </div>

    <p v-if="sons.isError.value" role="alert" class="m-0 text-sm text-primary-text">
      {{ sons.error.value?.message }}
    </p>

    <div v-else-if="sons.isPending.value" class="flex flex-col gap-3" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="h-24 animate-pulse rounded-[20px] bg-muted" />
    </div>

    <div
      v-else-if="elements.length === 0"
      class="flex flex-col items-start gap-3 rounded-[20px] border border-border bg-card p-6"
    >
      <h2 class="m-0 text-lg font-extrabold">
        {{ filtreActif ? "Aucun son ne correspond." : "Aucun son pour l'instant." }}
      </h2>
      <p class="m-0 text-[15px] text-foreground-2">
        {{
          filtreActif
            ? "Change de filtre ou cherche un autre mot."
            : "Importe un premier fichier : il reste privé tant que tu ne le partages pas."
        }}
      </p>
    </div>

    <ul v-else class="m-0 flex list-none flex-col gap-3 p-0" aria-label="Mes sons">
      <li v-for="son in elements" :key="son.id">
        <article
          :aria-labelledby="`son-${son.id}`"
          class="flex gap-5 rounded-[20px] border border-border bg-card p-4"
        >
          <Pochette
            :graine="son.id"
            :url="son.pochetteUrl"
            class="size-24 rounded-[14px] shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)] sm:size-32"
          />
          <div class="flex min-w-0 flex-auto flex-col gap-3">
            <div class="flex items-start gap-3">
              <div class="min-w-0 flex-auto">
                <p class="m-0 text-[13px] leading-[18px] text-muted-foreground">
                  <span class="font-bold text-primary-text">Son</span>
                  ·
                  <span class="tabular-nums"
                    ><span class="sr-only">Durée :</span>{{ formaterDuree(son.dureeMs) }}</span
                  >
                </p>
                <h2
                  :id="`son-${son.id}`"
                  class="m-0 truncate text-[19px] leading-6 font-extrabold tracking-[-0.02em]"
                >
                  {{ son.titre }}
                </h2>
              </div>
              <RouterLink
                :to="`/sons/${son.id}`"
                :aria-label="`Modifier « ${son.titre} »`"
                class="inline-flex min-h-11 shrink-0 items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2"
              >
                Modifier
              </RouterLink>
            </div>
            <p class="m-0 flex flex-wrap items-center gap-1.5">
              <BadgeStatut :statut="son.statut" />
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
        </article>
      </li>
    </ul>

    <nav v-if="pages > 1" aria-label="Pages de sons" class="flex items-center gap-3">
      <Button variante="secondaire" type="button" :disabled="page <= 1" @click="page -= 1">
        Précédente
      </Button>
      <span class="text-sm tabular-nums" aria-live="polite">Page {{ page }} sur {{ pages }}</span>
      <Button variante="secondaire" type="button" :disabled="page >= pages" @click="page += 1">
        Suivante
      </Button>
    </nav>
  </section>
</template>
