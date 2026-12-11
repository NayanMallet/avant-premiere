<script setup lang="ts">
import { computed } from "vue";

import { formaterPosition, positionParlee } from "@/shared/lib/temps";

import { ilYA, nomAuteur, pastille } from "../format";

import type { components } from "@avant-premiere/contract";

type Commentaire = components["schemas"]["Commentaire"];

/**
 * Écran 3, « Commentaires » : tous les avis du son, triés par moment. Survoler
 * ou parcourir un commentaire au clavier allume sa pastille sur la timeline.
 */
const props = defineProps<{
  commentaires: readonly Commentaire[];
  versions: readonly { readonly id: string; readonly libelle: string }[];
  chargement: boolean;
}>();
const emit = defineEmits<{ survol: [id: string | undefined] }>();

const maintenant = new Date();

const tries = computed(() =>
  props.commentaires.toSorted((a, b) => a.positionMs - b.positionMs || a.id.localeCompare(b.id)),
);

function version(commentaire: Commentaire): string | undefined {
  if (props.versions.length < 2) return undefined;
  return props.versions.find(({ id }) => id === commentaire.versionId)?.libelle.split(" · ")[0];
}
</script>

<template>
  <section
    aria-labelledby="titre-commentaires-stats"
    class="flex flex-col gap-2 rounded-[22px] border border-border bg-card p-5"
  >
    <h2
      id="titre-commentaires-stats"
      class="m-0 text-xl leading-[26px] font-extrabold tracking-[-0.025em]"
    >
      Commentaires
      <span class="font-bold text-muted-foreground tabular-nums">{{ commentaires.length }}</span>
    </h2>
    <p class="m-0 text-sm text-foreground-2">
      Survole un commentaire ou parcours-les au clavier : son instant s’allume sur la timeline.
    </p>
    <p v-if="chargement" role="status" class="m-0 text-sm text-muted-foreground">
      Chargement des commentaires…
    </p>
    <p
      v-else-if="tries.length === 0"
      class="m-0 rounded-2xl border border-dashed border-input p-4 text-sm text-foreground-2"
    >
      Aucun commentaire pour l’instant. Ils arriveront avec les écoutes de tes proches.
    </p>
    <ol v-else class="m-0 flex list-none flex-col p-0">
      <li v-for="commentaire in tries" :key="commentaire.id">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-2xl px-1 py-2.5 text-left outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          :aria-label="`${nomAuteur(commentaire.auteur)} à ${positionParlee(commentaire.positionMs)} : ${commentaire.texte}`"
          @mouseenter="emit('survol', commentaire.id)"
          @mouseleave="emit('survol', undefined)"
          @focus="emit('survol', commentaire.id)"
          @blur="emit('survol', undefined)"
          @click="emit('survol', commentaire.id)"
        >
          <span
            aria-hidden="true"
            class="flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold"
            :style="{
              background: pastille(nomAuteur(commentaire.auteur)).fond,
              color: pastille(nomAuteur(commentaire.auteur)).texte,
            }"
          >
            {{
              commentaire.auteur.anonyme
                ? "?"
                : nomAuteur(commentaire.auteur).charAt(0).toUpperCase()
            }}
          </span>
          <span class="flex min-w-0 flex-auto flex-col gap-0.5" aria-hidden="true">
            <span class="flex flex-wrap items-center gap-1.5 text-sm">
              <span class="font-extrabold">{{ nomAuteur(commentaire.auteur) }}</span>
              <span
                v-if="version(commentaire)"
                class="rounded-md bg-muted-2 px-1.5 text-[11px] leading-[18px] font-bold text-foreground-2"
              >
                {{ version(commentaire) }}
              </span>
              <span v-if="commentaire.creeLe" class="text-muted-foreground">
                · {{ ilYA(new Date(commentaire.creeLe), maintenant) }}
              </span>
            </span>
            <span class="text-[15px] leading-[22px]">{{ commentaire.texte }}</span>
          </span>
          <span
            aria-hidden="true"
            class="shrink-0 rounded-full bg-muted-2 px-2.5 py-1 text-[13px] font-bold tabular-nums"
          >
            {{ formaterPosition(commentaire.positionMs) }}
          </span>
        </button>
      </li>
    </ol>
  </section>
</template>
