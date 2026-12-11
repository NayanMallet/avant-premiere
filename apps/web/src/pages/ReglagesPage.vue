<script setup lang="ts">
import { useMonCompte } from "@/features/compte";
import {
  ReglagesBientot,
  ReglagesCompte,
  ReglagesDonnees,
  ReglagesNotifications,
  ReglagesPreferences,
  ReglagesStockage,
} from "@/features/reglages";
import Icone from "@/shared/ui/Icone.vue";

const compte = useMonCompte();

/** Le sommaire de l'écran 12 : une ancre par section. */
const SOMMAIRE = [
  { ancre: "compte", libelle: "Compte" },
  { ancre: "sons", libelle: "Pour tes nouveaux sons" },
  { ancre: "liens", libelle: "Liens de partage" },
  { ancre: "notifications", libelle: "Notifications" },
  { ancre: "stockage", libelle: "Stockage" },
  { ancre: "donnees", libelle: "Données et compte" },
  { ancre: "bientot", libelle: "Bientôt" },
] as const;
</script>

<template>
  <div class="mx-auto flex max-w-5xl flex-col gap-5">
    <header>
      <h1 class="m-0 text-4xl leading-10 font-extrabold tracking-[-0.035em]">Réglages</h1>
      <p class="m-0 mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Icone nom="coche" :taille="16" class="text-success-text" />
        Chaque changement est enregistré tout de suite.
      </p>
    </header>
    <div class="grid items-start gap-6 lg:grid-cols-[200px_1fr]">
      <nav aria-label="Sections des réglages" class="sticky top-6 hidden lg:block">
        <ul class="m-0 flex list-none flex-col gap-0.5 p-0">
          <li v-for="section in SOMMAIRE" :key="section.ancre">
            <a
              :href="`#${section.ancre}`"
              class="flex min-h-11 items-center rounded-[10px] px-3 text-sm font-medium text-foreground-2 no-underline hover:bg-muted hover:text-foreground"
              >{{ section.libelle }}</a
            >
          </li>
        </ul>
      </nav>
      <div class="flex min-w-0 flex-col gap-6">
        <ReglagesCompte v-if="compte.data.value" :compte="compte.data.value" />
        <ReglagesPreferences />
        <ReglagesNotifications />
        <ReglagesStockage />
        <ReglagesDonnees
          v-if="compte.data.value"
          :suppression-prevue-le="compte.data.value.suppressionPrevueLe"
        />
        <ReglagesBientot />
      </div>
    </div>
  </div>
</template>
