<script setup lang="ts">
import { ConfirmationEmail } from "@/features/reglages";
import Logo from "@/shared/ui/Logo.vue";

defineProps<{ jeton: string }>();
</script>

<template>
  <main class="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center gap-5 px-5 py-10">
    <Logo :taille="30" />
    <ConfirmationEmail :jeton="jeton" />
  </main>
</template>
