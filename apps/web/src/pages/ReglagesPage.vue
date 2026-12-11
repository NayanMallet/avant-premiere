<script setup lang="ts">
import { useMonCompte } from "@/features/compte";
import {
  ReglagesCompte,
  ReglagesDonnees,
  ReglagesNotifications,
  ReglagesPreferences,
  ReglagesStockage,
} from "@/features/reglages";

const compte = useMonCompte();
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-6">
    <header>
      <h1 class="m-0 text-[28px] font-extrabold tracking-tight">Réglages</h1>
      <p class="m-0 mt-1 text-muted-foreground">Chaque changement est enregistré tout de suite.</p>
    </header>
    <ReglagesCompte v-if="compte.data.value" :compte="compte.data.value" />
    <ReglagesPreferences />
    <ReglagesNotifications />
    <ReglagesStockage />
    <ReglagesDonnees
      v-if="compte.data.value"
      :suppression-prevue-le="compte.data.value.suppressionPrevueLe"
    />
  </div>
</template>
