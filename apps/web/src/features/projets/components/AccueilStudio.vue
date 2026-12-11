<script setup lang="ts">
import { computed, watch } from "vue";
import { RouterLink, useRouter } from "vue-router";

import Icone from "@/shared/ui/Icone.vue";

import { usePremiersPas } from "../api/requetes";

/**
 * L'accueil du studio. Dans la maquette, l'artiste arrive sur le tableau de
 * bord de son projet (écran 2) : on l'y envoie dès qu'il en a un. Avant, trois
 * premiers pas le mènent jusqu'au premier partage.
 */
const props = defineProps<{ prenom: string | undefined }>();

const pas = usePremiersPas();
const routeur = useRouter();

watch(
  () => pas.data.value?.projet,
  async (projet) => {
    if (projet) await routeur.replace(`/projets/${projet.id}`);
  },
  { immediate: true },
);

const etapes = computed(() => {
  const etat = pas.data.value;
  return [
    {
      titre: "Importe tes sons",
      aide: "Chaque son garde ses versions : démo, mix, master.",
      vers: "/importer",
      action: "Importer des sons",
      fait: (etat?.sons ?? 0) > 0,
    },
    {
      titre: "Range-les dans un EP ou un album",
      aide: "Tes proches t’aideront à choisir les sons qui le composent.",
      vers: "/projets/nouveau",
      action: "Créer un projet",
      fait: etat?.projet !== null && etat?.projet !== undefined,
    },
    {
      titre: "Fais-les écouter à tes proches",
      aide: "Un lien privé, des écoutes comptées, des avis et des votes.",
      vers: "/partages",
      action: "Créer un partage",
      fait: (etat?.partages ?? 0) > 0,
    },
  ];
});
const faites = computed(() => etapes.value.filter((etape) => etape.fait).length);
</script>

<template>
  <div v-if="pas.isPending.value || pas.data.value?.projet" class="flex flex-col gap-3">
    <div class="h-9 w-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />
    <p class="sr-only" role="status">Chargement du studio…</p>
  </div>
  <div v-else class="flex max-w-[760px] flex-col gap-6">
    <div class="flex flex-col gap-2">
      <h1 class="m-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em]">
        Bonjour{{ props.prenom ? `, ${props.prenom}` : "" }}.
      </h1>
      <p class="m-0 text-[15px] leading-[22px] text-foreground-2">
        Trois pas pour faire écouter tes inédits avant leur sortie.
        <span class="tabular-nums">{{ faites }} sur 3 faits.</span>
      </p>
    </div>
    <ol aria-label="Premiers pas" class="m-0 flex list-none flex-col gap-2 p-0">
      <li
        v-for="(etape, index) in etapes"
        :key="etape.vers"
        class="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[18px] border border-border bg-card p-4"
      >
        <span
          class="grid size-10 shrink-0 place-items-center rounded-full text-[15px] font-extrabold"
          :class="etape.fait ? 'bg-success-soft text-success-text' : 'bg-muted text-foreground-2'"
          aria-hidden="true"
        >
          <Icone v-if="etape.fait" nom="coche" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <div class="flex min-w-[220px] flex-[1_1_260px] flex-col">
          <h2 class="m-0 text-[17px] font-bold">
            {{ etape.titre }}<span v-if="etape.fait" class="sr-only"> (fait)</span>
          </h2>
          <p class="m-0 text-sm text-foreground-2">{{ etape.aide }}</p>
        </div>
        <RouterLink
          :to="etape.vers"
          class="inline-flex min-h-11 items-center rounded-[22px] px-4 text-sm font-bold no-underline"
          :class="
            etape.fait
              ? 'border border-input bg-muted text-foreground'
              : 'bg-primary text-primary-foreground'
          "
        >
          {{ etape.action }}
        </RouterLink>
      </li>
    </ol>
  </div>
</template>
