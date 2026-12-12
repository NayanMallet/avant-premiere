<script setup lang="ts">
import { ConfirmationEmail } from "@/features/reglages";
import AppLogo from "@/shared/ui/AppLogo.vue";

defineProps<{ jeton: string }>();
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-5 px-5 py-10">
    <AppLogo class="h-10" />
    <ConfirmationEmail :jeton="jeton" />
  </main>
</template>
