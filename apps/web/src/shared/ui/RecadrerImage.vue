<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";

import { cadrer, glisser, zoneSource, ZOOM_MAX, ZOOM_MIN } from "@/shared/lib/recadrage";

import { Button } from "./button";

import type { Cadrage, Dimensions, Point } from "@/shared/lib/recadrage";

/**
 * Recadrer et zoomer une image avant de l'envoyer (pochette d'un son ou d'un
 * projet, photo, bannière). Glisser l'image ou utiliser les flèches pour la
 * déplacer, le curseur ou + et − pour zoomer. Le fichier envoyé est un JPEG
 * aux dimensions de `sortie`, toujours sous la limite de 5 Mo de l'API.
 */
const props = withDefaults(
  defineProps<{
    fichier: File | null;
    titre: string;
    /** Largeur sur hauteur du cadre : 1 pour une pochette, 3 pour une bannière. */
    ratio?: number;
    /** Largeur du fichier produit, en pixels. */
    sortie?: number;
  }>(),
  { ratio: 1, sortie: 1400 },
);
const emit = defineEmits<{ valide: [image: Blob]; annule: [] }>();

const boite = ref<HTMLDialogElement | null>(null);
const zone = ref<HTMLElement | null>(null);
const source = ref<HTMLImageElement | null>(null);
const adresse = ref<string>();
const image = ref<Dimensions>();
const zoom = ref(1);
const centre = ref<Point>({ x: 0, y: 0 });
const enCours = ref(false);

const LARGEUR_CADRE = 320;
const cadre = computed<Dimensions>(() => ({
  largeur: LARGEUR_CADRE,
  hauteur: Math.round(LARGEUR_CADRE / props.ratio),
}));
const cadrage = computed<Cadrage | null>(() =>
  image.value === undefined ? null : cadrer(image.value, cadre.value, zoom.value, centre.value),
);
const px = (valeur: number) => `${String(valeur)}px`;
const styleImage = computed(() => {
  if (cadrage.value === null || image.value === undefined) return { display: "none" };
  const { echelle, centre: c } = cadrage.value;
  return {
    width: px(image.value.largeur * echelle),
    height: px(image.value.hauteur * echelle),
    transform: `translate(${px(cadre.value.largeur / 2 - c.x * echelle)}, ${px(cadre.value.hauteur / 2 - c.y * echelle)})`,
  };
});

function liberer(): void {
  if (adresse.value !== undefined) URL.revokeObjectURL(adresse.value);
  adresse.value = undefined;
  image.value = undefined;
}

watch(
  () => props.fichier,
  async (fichier) => {
    liberer();
    if (fichier === null) {
      boite.value?.close();
      return;
    }
    zoom.value = 1;
    adresse.value = URL.createObjectURL(fichier);
    await nextTick();
    const dialogue = boite.value;
    if (dialogue !== null && !dialogue.open) {
      if (typeof dialogue.showModal === "function") dialogue.showModal();
      else dialogue.setAttribute("open", "");
    }
  },
);
onBeforeUnmount(liberer);

function chargee(): void {
  const img = source.value;
  if (img === null) return;
  image.value = { largeur: img.naturalWidth, hauteur: img.naturalHeight };
  centre.value = { x: img.naturalWidth / 2, y: img.naturalHeight / 2 };
  zone.value?.focus();
}

function recaler(): void {
  if (cadrage.value !== null) centre.value = cadrage.value.centre;
}

let depart: { x: number; y: number } | null = null;
function appuyer(evenement: PointerEvent): void {
  depart = { x: evenement.clientX, y: evenement.clientY };
  (evenement.currentTarget as HTMLElement).setPointerCapture(evenement.pointerId);
}
function deplacer(evenement: PointerEvent): void {
  if (depart === null || cadrage.value === null) return;
  centre.value = glisser(cadrage.value, evenement.clientX - depart.x, evenement.clientY - depart.y);
  depart = { x: evenement.clientX, y: evenement.clientY };
  recaler();
}
function relacher(): void {
  depart = null;
}
function zoomer(delta: number): void {
  zoom.value = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number((zoom.value + delta).toFixed(2))));
  recaler();
}
function molette(evenement: WheelEvent): void {
  zoomer(evenement.deltaY < 0 ? 0.1 : -0.1);
}

const PAS = 12;
const TOUCHES: Record<string, () => void> = {
  ArrowLeft: () => {
    decaler(PAS, 0);
  },
  ArrowRight: () => {
    decaler(-PAS, 0);
  },
  ArrowUp: () => {
    decaler(0, PAS);
  },
  ArrowDown: () => {
    decaler(0, -PAS);
  },
  "+": () => {
    zoomer(0.1);
  },
  "=": () => {
    zoomer(0.1);
  },
  "-": () => {
    zoomer(-0.1);
  },
};
function decaler(dx: number, dy: number): void {
  if (cadrage.value === null) return;
  centre.value = glisser(cadrage.value, dx, dy);
  recaler();
}
function touche(evenement: KeyboardEvent): void {
  const action = TOUCHES[evenement.key];
  if (action === undefined) return;
  evenement.preventDefault();
  action();
}

async function valider(): Promise<void> {
  const img = source.value;
  if (img === null || cadrage.value === null) return;
  enCours.value = true;
  const zoneImage = zoneSource(cadre.value, cadrage.value);
  const toile = document.createElement("canvas");
  toile.width = props.sortie;
  toile.height = Math.round(props.sortie / props.ratio);
  const contexte = toile.getContext("2d");
  contexte?.drawImage(
    img,
    zoneImage.x,
    zoneImage.y,
    zoneImage.largeur,
    zoneImage.hauteur,
    0,
    0,
    toile.width,
    toile.height,
  );
  const blob = await new Promise<Blob | null>((resolve) => {
    toile.toBlob(resolve, "image/jpeg", 0.9);
  });
  enCours.value = false;
  if (blob !== null) emit("valide", blob);
}

function annuler(): void {
  emit("annule");
}
</script>

<template>
  <dialog
    ref="boite"
    aria-labelledby="recadrer-titre"
    class="m-auto w-[min(400px,calc(100vw-24px))] rounded-[22px] border border-border bg-background p-5 text-foreground backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    @cancel.prevent="annuler"
  >
    <h2 id="recadrer-titre" class="m-0 text-lg font-extrabold">{{ titre }}</h2>
    <p id="recadrer-aide" class="mt-1 mb-4 text-sm text-muted-foreground">
      Glisse l’image ou utilise les flèches pour la placer ; + et − pour zoomer.
    </p>
    <button
      ref="zone"
      type="button"
      aria-label="Image à recadrer"
      aria-describedby="recadrer-aide"
      class="relative mx-auto block cursor-grab border-0 p-0 touch-none overflow-hidden rounded-[14px] bg-muted outline-offset-2 select-none focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
      :style="{ width: px(cadre.largeur), height: px(cadre.hauteur) }"
      @pointerdown="appuyer"
      @pointermove="deplacer"
      @pointerup="relacher"
      @pointercancel="relacher"
      @wheel.prevent="molette"
      @keydown="touche"
    >
      <img
        v-if="adresse"
        ref="source"
        :src="adresse"
        alt=""
        draggable="false"
        class="absolute top-0 left-0 max-w-none origin-top-left"
        :style="styleImage"
        @load="chargee"
      />
    </button>
    <label class="mt-4 flex items-center gap-3 text-sm font-bold">
      Zoom
      <input
        v-model.number="zoom"
        type="range"
        :min="ZOOM_MIN"
        :max="ZOOM_MAX"
        step="0.05"
        class="flex-auto accent-primary"
        :aria-valuetext="`${String(Math.round(zoom * 100))} %`"
        @input="recaler"
      />
    </label>
    <div class="mt-5 flex justify-end gap-2">
      <Button type="button" variante="secondaire" @click="annuler">Annuler</Button>
      <Button type="button" :disabled="cadrage === null || enCours" @click="valider">
        {{ enCours ? "Préparation…" : "Valider le cadrage" }}
      </Button>
    </div>
  </dialog>
</template>
