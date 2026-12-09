<script setup lang="ts">
import { cn } from "@/shared/lib/cn";

import type { HTMLAttributes } from "vue";

const props = defineProps<{ class?: HTMLAttributes["class"] }>();
const modele = defineModel<string>({ default: "" });
</script>

<template>
  <input
    v-model="modele"
    :class="
      cn(
        'h-12 w-full rounded-md border border-input bg-muted px-3.5 text-base text-foreground aria-[invalid=true]:border-primary-text',
        props.class,
      )
    "
  />
</template>
