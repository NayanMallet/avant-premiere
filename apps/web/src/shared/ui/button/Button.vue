<script setup lang="ts">
import { Primitive } from "reka-ui";

import { cn } from "@/shared/lib/cn";

import { variantesBouton } from "./variantes";

import type { VariantesBouton } from "./variantes";
import type { PrimitiveProps } from "reka-ui";
import type { HTMLAttributes } from "vue";

interface Props extends PrimitiveProps {
  variante?: VariantesBouton["variante"];
  class?: HTMLAttributes["class"];
}

const props = withDefaults(defineProps<Props>(), {
  as: "button",
  variante: "principal",
  class: undefined,
});

defineSlots<{ default?: () => unknown }>();
</script>

<template>
  <Primitive
    :as="props.as"
    :as-child="props.asChild"
    :class="cn(variantesBouton({ variante: props.variante }), props.class)"
  >
    <slot />
  </Primitive>
</template>
