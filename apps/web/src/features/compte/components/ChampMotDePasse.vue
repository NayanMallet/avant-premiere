<script setup lang="ts">
import { ref } from "vue";

import { Button } from "@/shared/ui/button";

defineOptions({ inheritAttrs: false });

const modele = defineModel<string>({ default: "" });
const visible = ref(false);
</script>

<template>
  <div
    class="flex h-12 items-center rounded-md border border-input bg-muted focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-ring"
  >
    <input
      v-bind="$attrs"
      v-model="modele"
      :type="visible ? 'text' : 'password'"
      class="h-full min-w-0 flex-1 border-0 bg-transparent px-3.5 text-base text-foreground focus-visible:outline-none"
    />
    <Button
      variante="icone"
      type="button"
      class="w-auto rounded-[10px] px-3 text-[13px]"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      {{ visible ? "Masquer" : "Afficher" }} <span class="sr-only">le mot de passe</span>
    </Button>
  </div>
</template>
