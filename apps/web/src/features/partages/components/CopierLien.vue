<script setup lang="ts">
import { ref } from "vue";

import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

/** Un lien de partage, sélectionnable, avec un bouton pour le copier. */
const props = defineProps<{ url: string; etiquette: string }>();
const copie = ref(false);

async function copier(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.url);
    copie.value = true;
    annoncer("Lien copié. Colle-le dans ta conversation avec tes proches.");
  } catch {
    annoncer("Copie impossible : sélectionne le lien et copie-le à la main.");
  }
}

function toutSelectionner(evenement: FocusEvent): void {
  (evenement.target as HTMLInputElement).select();
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <input
      :value="url"
      :aria-label="etiquette"
      readonly
      class="min-h-11 min-w-0 flex-1 rounded-[14px] border border-input bg-muted px-3 font-mono text-sm"
      @focus="toutSelectionner"
    />
    <Button variante="secondaire" type="button" @click="copier">
      {{ copie ? "Copié" : "Copier le lien" }}
    </Button>
  </div>
</template>
