<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { useEcouterDansLeStudio } from "@/shared/lecture/ecouter";
import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useBibliotheque } from "../api/requetes";

import type { EntreeTracklist } from "../types";

defineProps<{ verrouille: boolean }>();
/**
 * Écran 10, à droite : la bibliothèque de l'artiste, d'où il ajoute ses sons
 * au projet ; chercher, filtrer, écouter avant d'ajouter.
 */
const sons = defineModel<EntreeTracklist[]>({ required: true });
const bibliotheque = useBibliotheque();
const ecouter = useEcouterDansLeStudio();
const recherche = ref("");

const FILTRES = [
  { valeur: "tous", libelle: "Tous" },
  { valeur: "recents", libelle: "Importés récemment" },
  { valeur: "sans-projet", libelle: "Sans projet" },
] as const;
type Filtre = (typeof FILTRES)[number]["valeur"];
const filtre = ref<Filtre>("tous");
/** « Importés récemment » : les sept derniers jours. */
const RECENT_MS = 7 * 86_400_000;

const presents = computed(() => new Set(sons.value.map((son) => son.sonId)));
const tous = computed(() => bibliotheque.data.value?.elements ?? []);
const trouves = computed(() => {
  const texte = recherche.value.trim().toLowerCase();
  const limite = Date.now() - RECENT_MS;
  return tous.value.filter(
    (son) =>
      son.titre.toLowerCase().includes(texte) &&
      (filtre.value !== "recents" || new Date(son.creeLe).getTime() >= limite) &&
      (filtre.value !== "sans-projet" || son.apercu.projet === null),
  );
});

function quand(creeLe: string): string {
  const date = new Date(creeLe);
  if (date.toDateString() === new Date().toDateString()) return "importé aujourd’hui";
  return `importé le ${date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}`;
}

function meta(son: (typeof tous.value)[number]): string {
  const parties = [son.dureeMs === null ? undefined : formaterPosition(son.dureeMs)];
  if (son.apercu.projet !== null) parties.push(`dans ${son.apercu.projet.titre}`);
  parties.push(quand(son.creeLe));
  return parties.filter((partie) => partie !== undefined).join(" · ");
}

function ajouter(sonId: string, titre: string): void {
  sons.value = [...sons.value, { sonId, titre, decision: "candidat" }];
  annoncer(`« ${titre} » ajouté au projet, en position ${String(sons.value.length)}.`);
}
</script>

<template>
  <section
    aria-labelledby="titre-bibliotheque"
    class="flex flex-col gap-3 rounded-[24px] border border-border bg-card p-5"
  >
    <div class="flex items-baseline justify-between gap-3">
      <h2 id="titre-bibliotheque" class="m-0 text-xl font-extrabold">Ta bibliothèque</h2>
      <span class="text-[13px] text-muted-foreground tabular-nums">
        {{ tous.length }} {{ tous.length > 1 ? "sons" : "son" }}
      </span>
    </div>
    <label for="recherche-bibliotheque" class="sr-only">Rechercher dans tes sons</label>
    <input
      id="recherche-bibliotheque"
      v-model="recherche"
      type="search"
      placeholder="Rechercher dans tes sons"
      class="h-12 rounded-3xl border border-input bg-muted px-4 text-base"
    />
    <fieldset class="m-0 flex flex-wrap gap-2 border-0 p-0">
      <legend class="sr-only">Filtrer la bibliothèque</legend>
      <label
        v-for="option in FILTRES"
        :key="option.valeur"
        class="relative inline-flex min-h-11 cursor-pointer items-center rounded-[22px] bg-muted px-4 text-sm font-bold text-foreground-2 has-checked:bg-inverse has-checked:text-inverse-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring"
      >
        <input
          v-model="filtre"
          type="radio"
          name="filtre-bibliotheque"
          :value="option.valeur"
          class="absolute inset-0 cursor-pointer opacity-0"
        />
        {{ option.libelle }}
      </label>
    </fieldset>
    <p v-if="bibliotheque.isPending.value" role="status" class="m-0 text-sm text-foreground-2">
      Chargement de tes sons…
    </p>
    <p v-else-if="trouves.length === 0" class="m-0 text-sm text-foreground-2">
      Aucun son ne correspond.
    </p>
    <ul v-else class="m-0 flex list-none flex-col gap-0.5 p-0">
      <li
        v-for="son in trouves"
        :key="son.id"
        class="flex items-center gap-3 rounded-[14px] py-1.5 pr-1 pl-1 hover:bg-muted"
      >
        <Pochette :graine="son.id" :url="son.pochetteUrl" class="size-12 shrink-0 rounded-[10px]" />
        <span class="flex min-w-0 flex-auto flex-col">
          <span class="truncate font-bold">{{ son.titre }}</span>
          <span class="truncate text-[13px] text-muted-foreground tabular-nums">{{
            meta(son)
          }}</span>
        </span>
        <button
          type="button"
          class="grid size-11 shrink-0 place-items-center rounded-full text-foreground-2 hover:bg-muted-2"
          :aria-label="`Écouter « ${son.titre} » avant de l’ajouter`"
          @click="ecouter(son.id)"
        >
          <Icone nom="lecture" :taille="18" />
        </button>
        <span
          v-if="presents.has(son.id)"
          class="inline-flex min-h-11 items-center gap-1 rounded-[22px] border border-success-line bg-success-soft px-4 text-sm font-bold text-success-text"
        >
          <Icone nom="coche" :taille="16" /> Ajouté
        </span>
        <button
          v-else
          type="button"
          class="inline-flex min-h-11 items-center gap-1 rounded-[22px] border border-input px-4 text-sm font-bold disabled:opacity-40"
          :disabled="verrouille"
          :aria-label="`Ajouter « ${son.titre} »`"
          @click="ajouter(son.id, son.titre)"
        >
          <Icone nom="plus" :taille="16" /> Ajouter
        </button>
      </li>
    </ul>
    <RouterLink
      to="/importer"
      class="flex items-center gap-3 rounded-[18px] border border-dashed border-input p-4 text-foreground no-underline hover:bg-muted"
    >
      <span
        class="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-text"
      >
        <Icone nom="importer" />
      </span>
      <span class="flex flex-col">
        <span class="font-bold">Un son pas encore importé ?</span>
        <span class="text-sm text-foreground-2">Importe-le, puis reviens l’ajouter ici.</span>
      </span>
    </RouterLink>
  </section>
</template>
