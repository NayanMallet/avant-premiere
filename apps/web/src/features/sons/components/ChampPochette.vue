<script setup lang="ts">
import { ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import ChoisirImage from "@/shared/ui/ChoisirImage.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useDeposerPochette } from "../api/requetes";

import type { Son } from "../types";

/**
 * Écrans 8 et 9 : la pochette d'un son (PUT /sons/{id}/pochette). L'image
 * est recadrée et zoomée avant l'envoi, puis envoyée en JPEG carré.
 */
const props = defineProps<{ son: Son; grande?: boolean }>();

const deposer = useDeposerPochette();
const erreur = ref<string>();

async function envoyer(image: Blob): Promise<void> {
  erreur.value = undefined;
  try {
    await deposer.mutateAsync({ id: props.son.id, image });
    annoncer("Pochette enregistrée.");
  } catch (probleme) {
    erreur.value =
      probleme instanceof ProblemeApi ? probleme.message : "L'envoi a échoué. Réessaie.";
    annoncer(erreur.value);
  }
}
</script>

<template>
  <div :class="grande ? 'flex flex-col gap-3.5' : 'flex items-center gap-4'">
    <Pochette
      :graine="son.id"
      :url="son.pochetteUrl"
      :class="
        grande
          ? 'aspect-square w-full max-w-[340px] rounded-[18px] shadow-[0_30px_60px_-32px_rgba(0,0,0,0.5)]'
          : 'size-28 rounded-[14px]'
      "
    />
    <div class="flex flex-col gap-2">
      <span class="font-bold">{{ son.pochetteUrl ? "Pochette" : "Ajoute une pochette" }}</span>
      <span class="text-sm text-muted-foreground"
        >JPG, PNG ou WebP : tu la recadres avant l’envoi</span
      >
      <ChoisirImage
        :id="`pochette-${son.id}`"
        titre-recadrage="Recadrer la pochette"
        :en-cours="deposer.isPending.value"
        :erreur="erreur"
        @choisie="envoyer"
      />
    </div>
  </div>
</template>
