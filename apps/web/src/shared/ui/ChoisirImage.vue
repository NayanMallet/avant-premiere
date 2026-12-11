<script setup lang="ts">
import { ref } from "vue";

import { annoncer } from "./annonce";
import RecadrerImage from "./RecadrerImage.vue";

/**
 * Le bouton « Importer une image » : vérifie le format, ouvre le recadrage,
 * puis rend un JPEG prêt à envoyer. L'original peut peser jusqu'à 20 Mo :
 * le fichier recadré passe toujours sous les 5 Mo acceptés par l'API.
 */
const props = withDefaults(
  defineProps<{
    id: string;
    libelle?: string;
    titreRecadrage: string;
    ratio?: number;
    sortie?: number;
    enCours?: boolean;
    /** Message d'erreur venu de l'envoi, affiché sous le bouton. */
    erreur?: string | undefined;
  }>(),
  { libelle: "Importer une image", ratio: 1, sortie: 1400, enCours: false, erreur: undefined },
);
const emit = defineEmits<{ choisie: [image: Blob] }>();

const TAILLE_ORIGINAL_MAX = 20 * 1024 * 1024;
const fichier = ref<File | null>(null);
const erreurChoix = ref<string>();

function choisir(evenement: Event): void {
  const champ = evenement.target as HTMLInputElement;
  const image = champ.files?.[0];
  champ.value = "";
  if (image === undefined) return;
  erreurChoix.value = undefined;
  if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) {
    erreurChoix.value = "Format non pris en charge : JPG, PNG ou WebP.";
  } else if (image.size > TAILLE_ORIGINAL_MAX) {
    erreurChoix.value = "Image trop lourde : 20 Mo au plus.";
  } else {
    fichier.value = image;
    return;
  }
  annoncer(erreurChoix.value);
}

function valide(image: Blob): void {
  fichier.value = null;
  emit("choisie", image);
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <input
      :id="props.id"
      type="file"
      accept="image/jpeg,image/png,image/webp"
      class="peer sr-only"
      :aria-describedby="`${props.id}-message`"
      :disabled="enCours"
      @change="choisir"
    />
    <label
      :for="props.id"
      class="inline-flex min-h-11 w-fit cursor-pointer items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:bg-muted-2"
    >
      {{ enCours ? "Envoi…" : libelle }}
    </label>
    <p :id="`${props.id}-message`" class="m-0 text-xs text-primary-text">
      {{ erreurChoix ?? erreur ?? "" }}
    </p>
    <RecadrerImage
      :fichier="fichier"
      :titre="titreRecadrage"
      :ratio="ratio"
      :sortie="sortie"
      @valide="valide"
      @annule="fichier = null"
    />
  </div>
</template>
