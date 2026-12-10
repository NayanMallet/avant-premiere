<script setup lang="ts">
import { RouterView } from "vue-router";

import { annonceCourante } from "@/shared/ui/annonce";
</script>

<template>
  <RouterView />
  <p class="sr-only" aria-live="polite">{{ annonceCourante }}</p>
</template>
