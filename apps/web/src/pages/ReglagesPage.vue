<script setup lang="ts">
import { ReglagesNotifications, ReglagesPreferences } from "@/features/reglages";
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-6">
    <header>
      <h1 class="m-0 text-[28px] font-extrabold tracking-tight">Réglages</h1>
      <p class="m-0 mt-1 text-muted-foreground">Chaque changement est enregistré tout de suite.</p>
    </header>
    <ReglagesPreferences />
    <ReglagesNotifications />
  </div>
</template>
