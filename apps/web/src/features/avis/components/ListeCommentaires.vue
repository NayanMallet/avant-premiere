<script setup lang="ts">
import { computed } from "vue";

import { formaterPosition, positionParlee } from "@/shared/lib/temps";

import type { CibleSon, Commentaire, ListeCommentaires } from "../types";

/**
 * Écran 1, « Commentaires » : triés par moment du son, chacun ramène le
 * lecteur à son instant. À l'aveugle, rien tant qu'on n'a pas donné son avis (R4).
 */
const props = defineProps<{
  liste: ListeCommentaires | undefined;
  chargement: boolean;
  son: CibleSon;
  positionMs: number;
}>();
const emit = defineEmits<{ chercher: [positionMs: number] }>();

/** Un commentaire est « en cours » quand la lecture passe à moins de 3 s de lui. */
const PROXIMITE_MS = 3000;

const elements = computed(() => props.liste?.elements ?? []);
const masques = computed(() => props.liste?.visiblesApresTonAvis === true);

function auteur(commentaire: Commentaire): string {
  if (commentaire.auteur.anonyme) return "Anonyme";
  return commentaire.auteur.prenom ?? "Un proche";
}

function initiale(commentaire: Commentaire): string {
  return commentaire.auteur.anonyme ? "?" : auteur(commentaire).charAt(0).toUpperCase();
}

function version(commentaire: Commentaire): string | undefined {
  if (props.son.versions.length < 2) return undefined;
  return props.son.versions.find((v) => v.id === commentaire.versionId)?.libelle.split(" · ")[0];
}

function enCours(commentaire: Commentaire): boolean {
  return Math.abs(commentaire.positionMs - props.positionMs) < PROXIMITE_MS;
}
</script>

<template>
  <section aria-labelledby="titre-commentaires" class="flex flex-col gap-2.5">
    <h2
      id="titre-commentaires"
      class="m-0 text-xl leading-[26px] font-extrabold tracking-[-0.025em]"
    >
      Commentaires
      <span
        v-if="elements.length > 0"
        class="text-base font-bold text-muted-foreground tabular-nums"
      >
        {{ elements.length }}
      </span>
    </h2>

    <p v-if="chargement" role="status" class="m-0 text-sm text-muted-foreground">
      Chargement des commentaires…
    </p>
    <p
      v-else-if="masques"
      class="m-0 rounded-2xl border border-dashed border-input bg-card p-4 text-sm leading-5 text-foreground-2"
    >
      Les commentaires de tes proches apparaîtront ici dès que tu auras commenté ou voté.
    </p>
    <p
      v-else-if="elements.length === 0"
      class="m-0 rounded-2xl border border-dashed border-input bg-card p-4 text-sm leading-5 text-foreground-2"
    >
      Aucun commentaire pour l’instant. Le premier sera peut-être le tien.
    </p>
    <ol
      v-else
      aria-label="Commentaires horodatés"
      class="m-0 flex list-none flex-col gap-1 rounded-[18px] border border-border bg-card p-1"
    >
      <li
        v-for="commentaire in elements"
        :key="commentaire.id"
        class="flex gap-2.5 rounded-[14px] py-2 pr-1 pl-2.5"
        :class="enCours(commentaire) ? 'bg-primary-soft' : ''"
      >
        <span
          aria-hidden="true"
          class="mt-1 flex size-8 shrink-0 items-center justify-center rounded-2xl bg-muted-2 text-[13px] font-extrabold text-foreground"
        >
          {{ initiale(commentaire) }}
        </span>
        <div class="min-w-0 flex-auto pt-0.5">
          <p class="m-0 flex flex-wrap items-center gap-1.5 text-sm leading-5 font-bold">
            {{ auteur(commentaire) }}
            <span
              v-if="version(commentaire) !== undefined"
              class="rounded-md bg-muted-2 px-1.5 text-[11px] leading-[18px] font-bold text-foreground-2"
            >
              {{ version(commentaire) }}
            </span>
            <span
              v-if="enCours(commentaire)"
              class="text-[11px] leading-[18px] font-bold text-primary-text"
            >
              · en cours
            </span>
          </p>
          <p class="mt-0.5 mb-0 text-[15px] leading-[21px] break-words text-foreground-2">
            {{ commentaire.texte }}
          </p>
        </div>
        <button
          type="button"
          :aria-label="`Écouter à ${positionParlee(commentaire.positionMs)}`"
          class="flex h-11 min-w-[52px] shrink-0 items-center justify-center self-start rounded-xl"
          @click="emit('chercher', commentaire.positionMs)"
        >
          <span
            class="inline-block rounded-xl bg-primary-soft px-[9px] py-[3px] text-[13px] leading-[18px] font-bold text-primary-text tabular-nums"
          >
            {{ formaterPosition(commentaire.positionMs) }}
          </span>
        </button>
      </li>
    </ol>
  </section>
</template>
