<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { useSon } from "../api/requetes";

import ChampPochette from "./ChampPochette.vue";
import FormulaireInfosSon from "./FormulaireInfosSon.vue";

/**
 * Écran 8 : après l'import, l'artiste personnalise chaque son (pochette,
 * titre, visibilité, détails). Les sons sont repris un par un.
 */
const props = defineProps<{ sonIds: readonly string[] }>();

const selection = ref(props.sonIds[0] ?? "");
const enregistres = ref(new Set<string>());
const son = useSon(selection);
const tousEnregistres = computed(
  () => props.sonIds.length > 0 && props.sonIds.every((id) => enregistres.value.has(id)),
);
const position = computed(() => props.sonIds.indexOf(selection.value) + 1);

function enregistre(id: string): void {
  enregistres.value = new Set([...enregistres.value, id]);
  const suivant = props.sonIds.find((autre) => !enregistres.value.has(autre));
  if (suivant !== undefined) selection.value = suivant;
}
</script>

<template>
  <section aria-labelledby="titre-infos" class="flex flex-col gap-6">
    <div>
      <h1 id="titre-infos" class="m-0 text-4xl leading-10 font-extrabold tracking-[-0.035em]">
        Personnalise tes sons.
      </h1>
      <p class="mt-2 mb-0 max-w-prose text-[15px] text-foreground-2">
        Pochette, titre, visibilité, détails : tout reste modifiable ensuite depuis la page Sons.
      </p>
    </div>

    <div v-if="sonIds.length === 0" class="flex flex-col gap-3">
      <p class="m-0">Aucun son à compléter.</p>
      <RouterLink to="/importer" class="font-bold text-primary-text">Importer des sons</RouterLink>
    </div>

    <div
      v-else-if="tousEnregistres"
      role="status"
      class="flex flex-col gap-3 rounded-[20px] border border-success-line bg-success-soft p-6"
    >
      <h2 class="m-0 text-xl font-extrabold">C’est enregistré.</h2>
      <p class="m-0">
        La préparation de l’écoute se termine en arrière-plan : tu peux la suivre sur la page Sons.
      </p>
      <div class="flex flex-wrap gap-3">
        <RouterLink to="/sons" class="font-bold text-primary-text">Voir mes sons</RouterLink>
        <RouterLink to="/importer" class="font-bold text-primary-text"
          >Importer d’autres sons</RouterLink
        >
      </div>
    </div>

    <div v-else class="flex flex-wrap gap-6">
      <nav v-if="sonIds.length > 1" aria-label="Sons importés" class="w-56 shrink-0">
        <ol class="m-0 flex list-none flex-col gap-1 p-0">
          <li v-for="(id, index) in sonIds" :key="id">
            <button
              type="button"
              :aria-current="id === selection ? 'step' : undefined"
              class="flex min-h-11 w-full items-center justify-between rounded-[10px] px-3 text-left text-sm font-bold"
              :class="id === selection ? 'bg-muted-2' : 'hover:bg-muted'"
              @click="selection = id"
            >
              Son {{ index + 1 }}
              <span v-if="enregistres.has(id)" class="text-xs text-success-text">Enregistré</span>
            </button>
          </li>
        </ol>
      </nav>

      <div class="flex min-w-0 flex-1 flex-col gap-6">
        <p v-if="sonIds.length > 1" class="m-0 text-sm font-bold text-muted-foreground">
          Son {{ position }} sur {{ sonIds.length }}
        </p>
        <div v-if="son.isPending.value" class="h-40 animate-pulse rounded-[20px] bg-muted" />
        <p v-else-if="son.isError.value" role="alert" class="m-0 text-primary-text">
          {{ son.error.value?.message }}
        </p>
        <template v-else-if="son.data.value">
          <ChampPochette :son="son.data.value" />
          <FormulaireInfosSon
            :key="son.data.value.id"
            :son="son.data.value"
            :libelle-envoi="position < sonIds.length ? 'Enregistrer et continuer' : 'Enregistrer'"
            @enregistre="enregistre(son.data.value.id)"
          />
        </template>
      </div>
    </div>
  </section>
</template>
