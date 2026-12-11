<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";

import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";

import { useProjetsDeLaBibliotheque, useSons } from "../api/requetes";
import { entreesDeLaBibliotheque, parMois } from "../bibliotheque";

import CarteProjet from "./CarteProjet.vue";
import CarteSon from "./CarteSon.vue";

import type { FiltreType } from "../bibliotheque";
import type { FiltresSons, SonResume, TriSons } from "../types";

/**
 * Écran 6 : sons, EP et albums de l'artiste, du dernier ajouté au plus
 * ancien, regroupés par mois. Les projets ne sont montrés qu'en première page.
 */
const PAR_PAGE = 50;
const tri = ref<TriSons>("-creeLe");
const type = ref<FiltreType>("tout");
const page = ref(1);
watch([tri, type], () => {
  page.value = 1;
});

const filtres = computed<FiltresSons>(() => ({
  tri: tri.value,
  page: page.value,
  limit: PAR_PAGE,
}));
const sons = useSons(filtres);
const projets = useProjetsDeLaBibliotheque();

const listeSons = computed(() => sons.data.value?.elements ?? []);
const listeProjets = computed(() => (page.value === 1 ? (projets.data.value?.elements ?? []) : []));
const parId = computed(
  () => new Map<string, SonResume>(listeSons.value.map((son) => [son.id, son])),
);
const maintenant = new Date();

const groupes = computed(() =>
  parMois(
    entreesDeLaBibliotheque(listeSons.value, listeProjets.value, type.value, tri.value),
    tri.value,
  ),
);

const totalSons = computed(() => sons.data.value?.pagination.total ?? 0);
const nombreDe = (genre: "ep" | "album"): number =>
  (projets.data.value?.elements ?? []).filter((projet) => projet.type === genre).length;
const FILTRES = computed<readonly { valeur: FiltreType; libelle: string; nombre: number }[]>(() => [
  { valeur: "tout", libelle: "Tout", nombre: totalSons.value + nombreDe("ep") + nombreDe("album") },
  { valeur: "son", libelle: "Sons", nombre: totalSons.value },
  { valeur: "ep", libelle: "EP", nombre: nombreDe("ep") },
  { valeur: "album", libelle: "Albums", nombre: nombreDe("album") },
]);

const pages = computed(() => Math.max(1, Math.ceil(totalSons.value / PAR_PAGE)));
const chargement = computed(() => sons.isPending.value || projets.isPending.value);
const erreur = computed(() => sons.error.value ?? projets.error.value);
</script>

<template>
  <section aria-labelledby="titre-sons" class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h1 id="titre-sons" class="m-0 text-4xl leading-10 font-extrabold tracking-[-0.035em]">
          Sons
        </h1>
        <p class="mt-1.5 mb-0 text-[15px] leading-5 text-muted-foreground">
          Tes sons, EP et albums, du dernier ajouté au plus ancien. Tout reste privé tant que tu ne
          partages pas.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <RouterLink
          to="/projets/nouveau"
          class="inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-5 text-sm font-bold text-foreground no-underline hover:bg-muted-2"
        >
          <Icone nom="disque" :taille="16" />
          Créer un EP ou un album
        </RouterLink>
        <RouterLink
          to="/importer"
          class="inline-flex min-h-11 items-center gap-2 rounded-[22px] bg-primary px-5 text-sm font-extrabold text-primary-foreground no-underline hover:brightness-105"
        >
          <Icone nom="importer" :taille="16" />
          Importer
        </RouterLink>
      </div>
    </header>

    <div class="flex flex-wrap items-center justify-between gap-3">
      <fieldset class="m-0 min-w-0 border-0 p-0">
        <legend class="sr-only">Afficher</legend>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="filtre in FILTRES"
            :key="filtre.valeur"
            type="button"
            :aria-pressed="type === filtre.valeur"
            class="inline-flex min-h-11 items-center gap-2 rounded-[22px] border px-4 text-sm font-bold"
            :class="
              type === filtre.valeur
                ? 'border-primary bg-primary-soft text-primary-text'
                : 'border-input bg-muted text-foreground hover:bg-muted-2'
            "
            @click="type = filtre.valeur"
          >
            {{ filtre.libelle }}
            <span class="text-xs tabular-nums opacity-80">{{ filtre.nombre }}</span>
          </button>
        </div>
      </fieldset>
      <div class="flex items-center gap-2">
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

    <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">
      {{ erreur.message }}
    </p>

    <div v-else-if="chargement" class="flex flex-col gap-3" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="h-40 animate-pulse rounded-[20px] bg-muted" />
    </div>

    <div
      v-else-if="groupes.length === 0"
      class="flex flex-col items-start gap-3 rounded-[20px] border border-border bg-card p-6"
    >
      <h2 class="m-0 text-lg font-extrabold">
        {{ type === "tout" ? "Aucun son pour l'instant." : "Rien dans cette catégorie." }}
      </h2>
      <p class="m-0 text-[15px] text-foreground-2">
        {{
          type === "tout"
            ? "Importe un premier fichier : il reste privé tant que tu ne le partages pas."
            : "Change de filtre, ou crée un EP ou un album à partir de tes sons."
        }}
      </p>
    </div>

    <template v-else>
      <section
        v-for="groupe in groupes"
        :key="groupe.mois"
        :aria-label="groupe.mois || 'Mes sons'"
        class="flex flex-col gap-3"
      >
        <h2
          v-if="groupe.mois"
          class="m-0 mt-2 text-xs font-extrabold tracking-[0.08em] text-muted-foreground uppercase"
        >
          {{ groupe.mois }}
        </h2>
        <ul class="m-0 flex list-none flex-col gap-3 p-0" :aria-label="`Ajoutés en ${groupe.mois}`">
          <li v-for="entree in groupe.entrees" :key="entree.id">
            <CarteSon v-if="entree.genre === 'son'" :son="entree.son" :maintenant="maintenant" />
            <CarteProjet v-else :projet="entree.projet" :sons="parId" :maintenant="maintenant" />
          </li>
        </ul>
      </section>
    </template>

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
