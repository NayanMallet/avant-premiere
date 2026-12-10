<script setup lang="ts">
import { computed, ref } from "vue";

import { annoncer } from "@/shared/ui/annonce";
import Icone from "@/shared/ui/Icone.vue";

import { useBibliotheque } from "../api/requetes";

import type { EntreeTracklist } from "../types";

defineProps<{ verrouille: boolean }>();
/**
 * Écran 10 : les sons du projet dans l'ordre d'écoute, et la bibliothèque
 * d'où on les ajoute. Les flèches déplacent un son au clavier comme à la souris.
 */
const sons = defineModel<EntreeTracklist[]>({ required: true });
const bibliotheque = useBibliotheque();
const recherche = ref("");

const presents = computed(() => new Set(sons.value.map((son) => son.sonId)));
const trouves = computed(() => {
  const texte = recherche.value.trim().toLowerCase();
  return (bibliotheque.data.value?.elements ?? []).filter((son) =>
    son.titre.toLowerCase().includes(texte),
  );
});

function ajouter(sonId: string, titre: string): void {
  sons.value = [...sons.value, { sonId, titre, decision: "candidat" }];
  annoncer(`« ${titre} » ajouté au projet, en position ${String(sons.value.length)}.`);
}

function retirer(index: number): void {
  const [retire] = sons.value.splice(index, 1);
  sons.value = [...sons.value];
  if (retire !== undefined) annoncer(`« ${retire.titre} » retiré du projet.`);
}

function deplacer(index: number, sens: -1 | 1): void {
  const cible = index + sens;
  const liste = [...sons.value];
  const [son] = liste.splice(index, 1);
  if (son === undefined || cible < 0 || cible > liste.length) return;
  liste.splice(cible, 0, son);
  sons.value = liste;
  annoncer(`« ${son.titre} » en position ${String(cible + 1)}.`);
}

const classeFleche =
  "grid size-11 place-items-center rounded-full text-foreground-2 hover:bg-muted disabled:opacity-30";
</script>

<template>
  <div class="grid gap-6 lg:grid-cols-2">
    <section aria-labelledby="titre-sons-projet" class="flex flex-col gap-3">
      <h2 id="titre-sons-projet" class="m-0 flex items-baseline gap-2 text-lg font-extrabold">
        Sons du projet
        <span class="text-sm font-bold text-muted-foreground tabular-nums">{{ sons.length }}</span>
      </h2>
      <p v-if="verrouille" class="m-0 flex items-center gap-2 text-sm font-bold text-primary-text">
        <Icone nom="cadenas" :taille="16" />
        Tracklist validée : déverrouille-la depuis le projet pour changer ses sons.
      </p>
      <p
        v-if="sons.length === 0"
        class="m-0 rounded-2xl border border-dashed border-input bg-card p-4 text-sm text-foreground-2"
      >
        <strong class="block text-foreground">Aucun son pour l’instant</strong>
        Ajoute des sons depuis ta bibliothèque.
      </p>
      <ol v-else class="m-0 flex list-none flex-col gap-2 p-0">
        <li
          v-for="(son, index) in sons"
          :key="son.sonId"
          class="flex items-center gap-2 rounded-2xl border border-border bg-card py-1 pr-1 pl-3"
        >
          <span class="w-6 text-sm font-bold text-muted-foreground tabular-nums">
            {{ index + 1 }}
          </span>
          <span class="min-w-0 flex-auto truncate font-bold">{{ son.titre }}</span>
          <button
            type="button"
            :class="classeFleche"
            :disabled="verrouille || index === 0"
            :aria-label="`Monter « ${son.titre} »`"
            @click="deplacer(index, -1)"
          >
            ↑
          </button>
          <button
            type="button"
            :class="classeFleche"
            :disabled="verrouille || index === sons.length - 1"
            :aria-label="`Descendre « ${son.titre} »`"
            @click="deplacer(index, 1)"
          >
            ↓
          </button>
          <button
            type="button"
            :class="classeFleche"
            :disabled="verrouille"
            :aria-label="`Retirer « ${son.titre} » du projet`"
            @click="retirer(index)"
          >
            <Icone nom="moins" />
          </button>
        </li>
      </ol>
      <p class="m-0 text-xs text-muted-foreground">
        Utilise les flèches pour changer l’ordre. Un son peut être dans plusieurs projets à la fois.
      </p>
    </section>

    <section aria-labelledby="titre-bibliotheque" class="flex flex-col gap-3">
      <h2 id="titre-bibliotheque" class="m-0 text-lg font-extrabold">Ta bibliothèque</h2>
      <label class="flex flex-col gap-1.5 text-sm font-bold">
        Rechercher dans tes sons
        <input
          v-model="recherche"
          type="search"
          class="h-12 rounded-md border border-input bg-muted px-3.5 text-base font-normal"
        />
      </label>
      <p v-if="bibliotheque.isPending.value" role="status" class="m-0 text-sm text-foreground-2">
        Chargement de tes sons…
      </p>
      <p v-else-if="trouves.length === 0" class="m-0 text-sm text-foreground-2">
        Aucun son ne correspond. Un son pas encore importé ? Importe-le, puis reviens l’ajouter ici.
      </p>
      <ul v-else class="m-0 flex list-none flex-col gap-2 p-0">
        <li
          v-for="son in trouves"
          :key="son.id"
          class="flex items-center gap-3 rounded-2xl border border-border py-1 pr-1 pl-3"
        >
          <span class="min-w-0 flex-auto truncate">{{ son.titre }}</span>
          <span v-if="presents.has(son.id)" class="px-3 text-sm font-bold text-muted-foreground">
            Ajouté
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
    </section>
  </div>
</template>
