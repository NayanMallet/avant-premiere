<script setup lang="ts">
import { ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import Pochette from "@/shared/ui/Pochette.vue";

import { useDeposerPochette } from "../api/requetes";
import { TAILLE_IMAGE_MAX_OCTETS } from "../format";

import type { Son } from "../types";

/** Écrans 8 et 9 : la pochette d'un son, JPG ou PNG de 5 Mo au plus (PUT /sons/{id}/pochette). */
const props = defineProps<{ son: Son; grande?: boolean }>();

const deposer = useDeposerPochette();
const erreur = ref<string>();
const idChamp = `pochette-${props.son.id}`;

async function choisir(evenement: Event): Promise<void> {
  const champ = evenement.target as HTMLInputElement;
  const image = champ.files?.[0];
  champ.value = "";
  if (image === undefined) return;
  erreur.value = undefined;
  if (!["image/jpeg", "image/png"].includes(image.type)) {
    erreur.value = "Format non pris en charge : JPG ou PNG.";
  } else if (image.size > TAILLE_IMAGE_MAX_OCTETS) {
    erreur.value = "Image trop lourde : 5 Mo au plus.";
  } else {
    try {
      await deposer.mutateAsync({ id: props.son.id, image });
      annoncer("Pochette enregistrée.");
      return;
    } catch (probleme) {
      erreur.value =
        probleme instanceof ProblemeApi ? probleme.message : "L'envoi a échoué. Réessaie.";
    }
  }
  annoncer(erreur.value);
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
      <span class="text-sm text-muted-foreground">JPG ou PNG carré, 1400 px minimum</span>
      <input
        :id="idChamp"
        type="file"
        accept="image/jpeg,image/png"
        class="peer sr-only"
        :aria-describedby="`${idChamp}-message`"
        :disabled="deposer.isPending.value"
        @change="choisir"
      />
      <label
        :for="idChamp"
        class="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:bg-muted-2"
      >
        {{ deposer.isPending.value ? "Envoi…" : "Importer une image" }}
      </label>
      <p :id="`${idChamp}-message`" class="m-0 text-xs text-primary-text">{{ erreur ?? "" }}</p>
    </div>
  </div>
</template>
