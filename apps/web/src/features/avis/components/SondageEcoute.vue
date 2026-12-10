<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

import { useResultats, useSondage, useVoter } from "../api/requetes";

import type { OptionSondage } from "../types";

/**
 * Écran 1, carte « Sondage de … » (lignes 69 à 72) : écouter chaque option,
 * voter une fois, changer son vote tant que le sondage est ouvert (R1, R2).
 */
const props = defineProps<{
  sondageId: string;
  sonId: string;
  nomScene: string;
  versionId: string;
}>();
const emit = defineEmits<{ chercher: [positionMs: number]; changerVersion: [versionId: string] }>();

const sondage = useSondage(
  () => props.sondageId,
  () => true,
);
const liens = computed(() => sondage.data.value?.liens ?? {});
const resultats = useResultats(
  () => props.sondageId,
  () => liens.value.resultats !== undefined,
);
const voter = useVoter(
  () => props.sondageId,
  () => props.sonId,
);

/** Le contrat ne dit pas pour quelle option on a voté : on s'en souvient pour cette visite. */
const monChoix = ref<string>();
const enChangement = ref(false);
const erreur = ref<string>();

const aVote = computed(() => liens.value.changerVote !== undefined);
const peutVoter = computed(
  () => liens.value.voter !== undefined || (aVote.value && enChangement.value),
);

const votes = computed(() => {
  const parOption = new Map<string, number>();
  for (const option of resultats.data.value?.options ?? []) parOption.set(option.id, option.votes);
  return parOption;
});
const votants = computed(() => resultats.data.value?.votants ?? 0);

function pourcentage(option: OptionSondage): number {
  if (votants.value === 0) return 0;
  return Math.round(((votes.value.get(option.id) ?? 0) / votants.value) * 100);
}

function precision(option: OptionSondage): string | undefined {
  if (option.debutMs === undefined || option.finMs === undefined) return undefined;
  return `Extrait ${formaterPosition(option.debutMs)} – ${formaterPosition(option.finMs)}`;
}

function enEcoute(option: OptionSondage): boolean {
  return option.versionId !== undefined && option.versionId === props.versionId;
}

function ecouter(option: OptionSondage): void {
  if (option.versionId !== undefined) emit("changerVersion", option.versionId);
  if (option.debutMs !== undefined) emit("chercher", option.debutMs);
}

async function choisir(option: OptionSondage): Promise<void> {
  erreur.value = undefined;
  try {
    await voter.mutateAsync({ optionId: option.id, changer: aVote.value });
  } catch (probleme) {
    erreur.value = probleme instanceof ProblemeApi ? probleme.message : "Le vote n’est pas passé.";
    return;
  }
  monChoix.value = option.id;
  enChangement.value = false;
  annoncer(`Vote enregistré pour ${option.libelle}.`);
}

function piedApresVote(): string {
  if (liens.value.resultats === undefined)
    return `Vote enregistré. ${props.nomScene} verra les résultats.`;
  const pluriel = votants.value > 1 ? "s" : "";
  return `${String(votants.value)} vote${pluriel} · tu peux encore changer d’avis.`;
}

function piedAvantVote(clotureLe: string | null | undefined): string {
  if (clotureLe === null || clotureLe === undefined) return "Un vote par personne.";
  const date = new Date(clotureLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  return `Un vote par personne · clôture le ${date}.`;
}

const pied = computed(() => {
  const donnees = sondage.data.value;
  if (donnees?.statut === "clos") return "Sondage clos.";
  if (aVote.value && !enChangement.value) return piedApresVote();
  return piedAvantVote(donnees?.clotureLe);
});
</script>

<template>
  <section
    v-if="sondage.data.value !== undefined"
    aria-labelledby="titre-sondage"
    class="flex flex-col gap-3 rounded-[22px] border border-input bg-card p-[18px]"
  >
    <div>
      <p
        class="mt-0 mb-1.5 text-xs leading-4 font-extrabold tracking-[0.07em] text-primary-text uppercase"
      >
        Sondage de {{ nomScene }}
      </p>
      <h2 id="titre-sondage" class="m-0 text-xl leading-[26px] font-extrabold tracking-[-0.025em]">
        {{ sondage.data.value.question }}
      </h2>
      <p v-if="sondage.data.value.aveugle" class="mt-1.5 mb-0 text-sm text-muted-foreground">
        Les options sont anonymisées : écoute-les sans savoir laquelle est laquelle.
      </p>
    </div>

    <ul class="m-0 flex list-none flex-col gap-3 p-0">
      <li
        v-for="option in sondage.data.value.options"
        :key="option.id"
        class="flex flex-col gap-2.5 rounded-2xl border p-2.5 pr-3"
        :class="
          monChoix === option.id ? 'border-primary bg-primary-soft' : 'border-border bg-muted'
        "
      >
        <div class="flex items-center gap-3">
          <Button
            type="button"
            variante="icone"
            :aria-label="`Écouter ${option.libelle}`"
            :aria-pressed="enEcoute(option)"
            class="bg-inverse text-inverse-foreground hover:bg-inverse"
            @click="ecouter(option)"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M7 4.5v15l12.5-7.5z" />
            </svg>
          </Button>
          <div class="min-w-0 flex-auto">
            <p class="m-0 text-base leading-[21px] font-bold">{{ option.libelle }}</p>
            <p
              v-if="precision(option) !== undefined"
              class="mt-px mb-0 text-[13px] text-muted-foreground tabular-nums"
            >
              {{ precision(option) }}
            </p>
          </div>
          <Button
            v-if="peutVoter"
            type="button"
            variante="secondaire"
            :aria-label="`Voter pour ${option.libelle}`"
            :disabled="voter.isPending.value"
            @click="choisir(option)"
          >
            Voter
          </Button>
          <span
            v-else-if="resultats.data.value !== undefined"
            class="shrink-0 text-lg font-extrabold tabular-nums"
          >
            {{ pourcentage(option) }} %
          </span>
        </div>
        <span
          v-if="!peutVoter && resultats.data.value !== undefined"
          aria-hidden="true"
          class="block h-1.5 overflow-hidden rounded-[3px] bg-muted-2"
        >
          <span
            class="block h-full rounded-[3px] bg-primary transition-[width] duration-500"
            :style="{ width: `${String(pourcentage(option))}%` }"
          />
        </span>
      </li>
    </ul>

    <p v-if="erreur !== undefined" role="alert" class="m-0 text-sm text-primary-text">
      {{ erreur }}
    </p>
    <div class="flex min-h-11 items-center justify-between gap-3">
      <p class="m-0 text-[13px] text-muted-foreground">{{ pied }}</p>
      <Button
        v-if="aVote && !enChangement && sondage.data.value.statut === 'ouvert'"
        type="button"
        variante="lien"
        @click="enChangement = true"
      >
        Changer mon vote
      </Button>
    </div>
  </section>
</template>
