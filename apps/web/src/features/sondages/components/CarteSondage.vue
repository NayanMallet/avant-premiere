<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

import { ProblemeApi } from "@/shared/api/probleme";
import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";

import { useCloreSondage, useResultats, useSondage, useSonDuSondage } from "../api/requetes";
import { LETTRES } from "../brouillon";

import type { OptionSondage, SondageResume } from "../types";

/** Écran 14, un sondage : ses options, leurs résultats, « Clore maintenant » (ligne 73). */
const props = defineProps<{ resume: SondageResume }>();

const detail = useSondage(() => props.resume.id);
const resultats = useResultats(() => props.resume.id);
const clore = useCloreSondage();

const ouvert = computed(() => props.resume.statut === "ouvert");
const son = useSonDuSondage(() => detail.data.value?.options[0]);
const sonId = computed(() => son.data.value?.id);
/** « Minuit sur la Garonne · à l'aveugle · résultats après le vote ». */
const contexte = computed(() => {
  const sondage = detail.data.value;
  return [
    son.data.value?.titre,
    sondage?.aveugle === true ? "à l’aveugle" : undefined,
    sondage?.resultatsVisibles === "artiste"
      ? "résultats pour toi seul"
      : "résultats après le vote",
  ]
    .filter((partie) => partie !== undefined)
    .join(" · ");
});
const votants = computed(() => resultats.data.value?.votants ?? props.resume.votants);

const votes = computed(() => {
  const parOption = new Map<string, number>();
  for (const option of resultats.data.value?.options ?? []) parOption.set(option.id, option.votes);
  return parOption;
});
const enTete = computed(() => {
  const max = Math.max(0, ...votes.value.values());
  return max === 0 ? undefined : [...votes.value].find(([, n]) => n === max)?.[0];
});

function pourcentage(option: OptionSondage): number {
  if (votants.value === 0) return 0;
  return Math.round(((votes.value.get(option.id) ?? 0) / votants.value) * 100);
}

function precision(option: OptionSondage): string {
  if (option.debutMs !== undefined && option.finMs !== undefined)
    return `extrait ${formaterPosition(option.debutMs)}–${formaterPosition(option.finMs)}`;
  return "version";
}

function dateCourte(iso: string): string {
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function dateDe(clotureLe: string | null | undefined): string | undefined {
  if (clotureLe === null || clotureLe === undefined) return undefined;
  return `${ouvert.value ? "clôture" : "clos"} le ${dateCourte(clotureLe)}`;
}

const meta = computed(() => {
  const sondage = detail.data.value;
  return [
    `${String(votants.value)} votant${votants.value > 1 ? "s" : ""}`,
    dateDe(sondage?.clotureLe),
  ]
    .filter((partie) => partie !== undefined)
    .join(" · ");
});

async function cloreMaintenant(): Promise<void> {
  try {
    await clore.mutateAsync(props.resume.id);
    annoncer(`Sondage « ${props.resume.question} » clos.`);
  } catch (probleme) {
    annoncer(
      probleme instanceof ProblemeApi ? probleme.message : "Le sondage n’a pas pu être clos.",
    );
  }
}
</script>

<template>
  <article
    :aria-labelledby="`titre-${resume.id}`"
    class="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-5"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="m-0 flex items-center gap-2 text-[13px] font-bold">
          <span
            class="inline-flex items-center gap-1.5 rounded-xl px-2 py-0.5"
            :class="ouvert ? 'bg-success-soft text-success-text' : 'bg-muted-2 text-foreground-2'"
          >
            <span
              aria-hidden="true"
              class="size-1.5 rounded-full"
              :class="ouvert ? 'bg-success-text' : 'bg-muted-foreground'"
            />
            {{ ouvert ? "Ouvert" : "Clos" }}
          </span>
          <span v-if="detail.data.value" class="font-medium text-muted-foreground">{{
            contexte
          }}</span>
        </p>
        <h2
          :id="`titre-${resume.id}`"
          tabindex="-1"
          class="mt-2 mb-0 text-xl leading-[26px] font-extrabold tracking-[-0.025em]"
        >
          {{ resume.question }}
        </h2>
        <p class="mt-1 mb-0 text-[13px] text-muted-foreground">{{ meta }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <RouterLink
          v-if="sonId"
          :to="`/sons/${sonId}/statistiques`"
          :aria-label="`Statistiques du son de « ${resume.question} »`"
          class="inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2"
        >
          <Icone nom="statistiques" :taille="16" />
          Statistiques
        </RouterLink>
        <Button
          v-if="ouvert"
          type="button"
          variante="secondaire"
          :aria-label="`Clore maintenant le sondage « ${resume.question} »`"
          :disabled="clore.isPending.value"
          @click="cloreMaintenant"
        >
          Clore maintenant
        </Button>
      </div>
    </div>

    <ul
      v-if="detail.data.value !== undefined"
      :aria-label="`Résultats de « ${resume.question} »`"
      class="m-0 flex list-none flex-col gap-3 p-0"
    >
      <li v-for="(option, index) in detail.data.value.options" :key="option.id">
        <span class="flex items-center gap-2 text-sm">
          <span
            aria-hidden="true"
            class="flex size-6 shrink-0 items-center justify-center rounded-xl bg-muted-2 text-xs font-extrabold"
          >
            {{ LETTRES[index] }}
          </span>
          <span class="font-bold">{{ option.libelle }}</span>
          <span class="text-muted-foreground">{{ precision(option) }}</span>
          <span v-if="enTete === option.id" class="text-xs font-bold text-success-text"
            >· en tête</span
          >
          <span class="ml-auto font-extrabold tabular-nums">
            {{ pourcentage(option) }} %
            <span class="text-xs font-medium text-muted-foreground"
              >({{ votes.get(option.id) ?? 0 }} vote{{
                (votes.get(option.id) ?? 0) > 1 ? "s" : ""
              }})</span
            >
          </span>
        </span>
        <span
          aria-hidden="true"
          class="mt-1.5 block h-1.5 overflow-hidden rounded-[3px] bg-muted-2"
        >
          <span
            class="block h-full rounded-[3px]"
            :class="enTete === option.id ? 'bg-primary' : 'bg-muted-foreground'"
            :style="{ width: `${String(pourcentage(option))}%` }"
          />
        </span>
      </li>
    </ul>
  </article>
</template>
