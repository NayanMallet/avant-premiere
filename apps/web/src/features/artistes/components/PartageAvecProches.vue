<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useCoulissesDuProfil } from "../api/requetes";

/**
 * Écran 11, vue de l'artiste : ses projets et ce qui en est partagé. Les
 * visiteurs ne voient jamais cette section (les inédits restent privés).
 */
const coulisses = useCoulissesDuProfil(true);

const TYPES = { ep: "EP", album: "Album" } as const;

const projets = computed(() => {
  const donnees = coulisses.data.value;
  if (donnees === undefined) return [];
  return donnees.projets.elements.map((projet) => {
    const liens = donnees.partages.filter(
      (partage) =>
        partage.cible.type === "projet" &&
        partage.cible.id === projet.id &&
        partage.statut === "actif",
    ).length;
    const sons = `${String(projet.sons)} ${projet.sons > 1 ? "sons" : "son"}`;
    const etat =
      liens === 0
        ? "pas encore partagé"
        : `${String(liens)} ${liens > 1 ? "liens actifs" : "lien actif"}`;
    return { ...projet, partage: liens > 0, detail: `${TYPES[projet.type]} · ${sons} · ${etat}` };
  });
});

const BOUTON =
  "inline-flex min-h-11 shrink-0 items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2";
</script>

<template>
  <section
    aria-labelledby="titre-proches"
    class="flex flex-col gap-3.5 rounded-[22px] border border-border bg-card p-5"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="titre-proches" class="m-0 text-xl font-extrabold">Partagé avec tes proches</h2>
      <span
        class="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted-2 px-3 text-xs font-bold text-foreground-2"
      >
        <Icone nom="cadenas" :taille="12" /> Seulement les personnes invitées
      </span>
    </div>
    <ul v-if="projets.length > 0" class="m-0 flex list-none flex-col gap-1 p-0">
      <li v-for="projet in projets" :key="projet.id" class="flex min-h-16 items-center gap-3 py-1">
        <Pochette
          :graine="projet.id"
          :url="projet.pochetteUrl"
          class="size-[52px] shrink-0 rounded-[9px]"
        />
        <span class="min-w-0 flex-auto">
          <span class="block text-[15px] font-bold">{{ projet.titre }}</span>
          <span class="block text-[13px] text-muted-foreground">{{ projet.detail }}</span>
        </span>
        <RouterLink
          v-if="projet.partage"
          :to="`/projets/${projet.id}`"
          :aria-label="`Gérer « ${projet.titre} »`"
          :class="BOUTON"
          >Gérer</RouterLink
        >
        <RouterLink
          v-else
          :to="{ path: '/partages', query: { projet: projet.id } }"
          :aria-label="`Partager « ${projet.titre} »`"
          :class="BOUTON"
          >Partager</RouterLink
        >
      </li>
    </ul>
    <p v-else-if="coulisses.isSuccess.value" class="m-0 text-muted-foreground">
      Aucun projet pour l’instant : regroupe tes sons en EP ou en album pour les partager ensemble.
    </p>
  </section>
</template>
