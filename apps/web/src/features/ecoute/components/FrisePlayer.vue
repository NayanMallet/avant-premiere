<script setup lang="ts">
import { computed } from "vue";

import { useFormeOnde } from "@/shared/api/forme-onde";
import { barresDepuisFormeOnde } from "@/shared/lib/forme-onde";
import { formaterPosition, positionParlee } from "@/shared/lib/temps";

/**
 * La frise du lecteur (écran 1) : des barres, la tête de lecture et, par-dessus,
 * le vrai curseur (input range) qui porte le clavier et les lecteurs d'écran.
 * Les barres suivent la forme d'onde calculée par le worker ; en attendant
 * (ou si elle manque), un motif stable tiré de l'identifiant de la version.
 */
const props = defineProps<{
  versionId: string;
  positionMs: number;
  dureeMs: number;
  /**
   * Le proche n'a d'identité qu'après son premier « Écouter » (ADR 0007) : la
   * forme d'onde, réservée à qui a accès au son, se lit à partir de là.
   */
  identifie?: boolean;
}>();
const emit = defineEmits<{ chercher: [positionMs: number] }>();

const NOMBRE_BARRES = 64;

const formeOnde = useFormeOnde(() => (props.identifie ? props.versionId : ""));

/** Hauteurs pseudo-aléatoires mais stables (FNV-1a), adoucies vers les bords du son. */
const motif = computed(() => {
  let graine = 2_166_136_261;
  for (const caractere of props.versionId) {
    graine = Math.imul(graine ^ (caractere.codePointAt(0) ?? 0), 16_777_619) >>> 0;
  }
  return Array.from({ length: NOMBRE_BARRES }, (_, index) => {
    graine = Math.imul(graine ^ (graine >>> 15), 2_246_822_507) >>> 0;
    const bruit = (graine % 1000) / 1000;
    const enveloppe = Math.sin((Math.PI * (index + 0.5)) / NOMBRE_BARRES);
    return Math.round(22 + 70 * enveloppe * (0.45 + 0.55 * bruit));
  });
});

const hauteurs = computed(() => {
  const forme = formeOnde.data.value;
  return (forme ? barresDepuisFormeOnde(forme, NOMBRE_BARRES) : null) ?? motif.value;
});

const avancement = computed(() =>
  props.dureeMs === 0 ? 0 : Math.min(100, (props.positionMs / props.dureeMs) * 100),
);

function chercher(evenement: Event): void {
  emit("chercher", Number((evenement.target as HTMLInputElement).value));
}
</script>

<template>
  <div>
    <div
      class="relative h-16 rounded-[10px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[6px] has-[:focus-visible]:outline-ring"
    >
      <div aria-hidden="true" class="absolute inset-0 flex items-center gap-0.5">
        <span
          v-for="(hauteur, index) in hauteurs"
          :key="index"
          class="flex-1 rounded-[2px] transition-colors duration-300"
          :class="((index + 0.5) / NOMBRE_BARRES) * 100 <= avancement ? 'bg-primary' : 'bg-muted-2'"
          :style="{ height: `${String(hauteur)}%` }"
        />
      </div>
      <span
        aria-hidden="true"
        class="absolute -top-1.5 -bottom-1.5 -ml-[1.5px] w-[3px] rounded-[2px] bg-foreground shadow-[0_0_0_2px_var(--background)]"
        :style="{ left: `${String(avancement)}%` }"
      />
      <input
        type="range"
        min="0"
        :max="dureeMs"
        step="1000"
        :value="positionMs"
        aria-label="Position dans le son"
        :aria-valuetext="`${positionParlee(positionMs)} sur ${positionParlee(dureeMs)}`"
        class="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
        @change="chercher"
      />
    </div>
    <div
      class="mt-1.5 flex justify-between text-[13px] leading-5 font-semibold text-muted-foreground tabular-nums"
      aria-hidden="true"
    >
      <span>{{ formaterPosition(positionMs) }}</span>
      <span>{{ formaterPosition(dureeMs) }}</span>
    </div>
  </div>
</template>
