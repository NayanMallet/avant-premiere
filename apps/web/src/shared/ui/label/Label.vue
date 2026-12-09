<script setup lang="ts">
import { Label } from "reka-ui";

import { cn } from "@/shared/lib/cn";

import type { HTMLAttributes } from "vue";

const props = defineProps<{ for: string; class?: HTMLAttributes["class"] }>();
defineSlots<{ default?: () => unknown }>();
</script>

<template>
  <Label
    :for="props.for"
    :class="cn('mb-1.5 block text-[13px] leading-[18px] font-bold text-foreground-2', props.class)"
  >
    <slot />
  </Label>
</template>
