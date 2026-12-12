<script setup lang="ts">
import { RouterLink } from "vue-router";

import AppLogo from "@/shared/ui/AppLogo.vue";
import { Button } from "@/shared/ui/button";
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-5 px-5 py-10">
    <AppLogo class="h-10" />
    <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">Page introuvable</h1>
    <p class="m-0 text-[15px] text-foreground-2">Cette adresse ne mène nulle part.</p>
    <Button as-child><RouterLink to="/connexion">Aller à la connexion</RouterLink></Button>
  </main>
</template>
