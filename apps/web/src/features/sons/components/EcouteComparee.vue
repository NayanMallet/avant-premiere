<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { useFormeOnde } from "@/shared/api/forme-onde";
import { useLecteurStudio } from "@/shared/lecture/studio";
import { barresDepuisFormeOnde } from "@/shared/lib/forme-onde";
import { formaterPosition } from "@/shared/lib/temps";
import Icone from "@/shared/ui/Icone.vue";

import type { Son, VersionListee } from "../types";

/**
 * Écran 9, « Écoute comparée » : l'artiste écoute ses mixes dans le lecteur
 * du studio et passe de l'un à l'autre au même moment, comme ses proches.
 */
const props = defineProps<{ son: Son; versions: readonly VersionListee[] }>();

const lecteur = useLecteurStudio();
const pretes = computed(() => props.versions.filter((version) => version.statut === "pret"));
const choisie = ref(props.son.versionPrincipaleId);
watch(pretes, (liste) => {
  if (!liste.some(({ id }) => id === choisie.value)) choisie.value = liste[0]?.id ?? "";
});
const version = computed(() => pretes.value.find(({ id }) => id === choisie.value));

const BARRES = 96;
const forme = useFormeOnde(() => choisie.value);
const hauteurs = computed(() => {
  const donnees = forme.data.value;
  return (
    (donnees ? barresDepuisFormeOnde(donnees, BARRES) : null) ??
    Array.from({ length: BARRES }, (_, index) => 35 + ((index * 37) % 50))
  );
});

const enCours = computed(() => lecteur.etat.piste?.sonId === props.son.id);

function ecouter(): void {
  lecteur.jouer({
    sonId: props.son.id,
    titre: props.son.titre,
    sousTitre: `${props.son.artiste.nomScene} · écoute comparée`,
    pochetteUrl: props.son.pochetteUrl ?? null,
    dureeMs: props.son.dureeMs ?? 0,
    versions: pretes.value.map(({ id, libelle }) => ({ id, libelle })),
    versionId: choisie.value,
    lien: { vers: `/sons/${props.son.id}/statistiques`, libelle: "Statistiques" },
  });
}
</script>

<template>
  <section
    aria-labelledby="titre-ecoute-comparee"
    class="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-5"
  >
    <div class="flex flex-wrap items-center gap-4">
      <button
        type="button"
        :disabled="version === undefined"
        :aria-label="`Écouter « ${version?.libelle ?? ''} » dans le lecteur du studio`"
        class="grid size-[52px] shrink-0 place-items-center rounded-full bg-inverse text-inverse-foreground disabled:opacity-50"
        @click="ecouter()"
      >
        <Icone nom="lecture" />
      </button>
      <div class="min-w-[220px] flex-[1_1_300px]">
        <h2 id="titre-ecoute-comparee" class="m-0 text-lg font-extrabold">Écoute comparée</h2>
        <p class="m-0 text-[13px] text-foreground-2">
          Change de version dans le lecteur du bas pendant la lecture : tu restes au même moment,
          comme tes proches.
        </p>
      </div>
      <fieldset class="m-0 flex gap-1 rounded-[24px] border-0 bg-muted p-1">
        <legend class="sr-only">Version à écouter</legend>
        <label
          v-for="option in pretes"
          :key="option.id"
          class="relative flex min-h-10 cursor-pointer items-center rounded-[20px] px-4 text-sm font-bold text-foreground-2 has-checked:bg-inverse has-checked:text-inverse-foreground has-focus-visible:outline-2 has-focus-visible:outline-ring"
        >
          <input
            v-model="choisie"
            type="radio"
            name="version-comparee"
            :value="option.id"
            class="absolute inset-0 cursor-pointer opacity-0"
          />
          {{ option.libelle }}
        </label>
      </fieldset>
    </div>
    <div class="flex h-[72px] items-center gap-[3px]" aria-hidden="true">
      <span
        v-for="(hauteur, index) in hauteurs"
        :key="index"
        class="min-w-0 flex-1 rounded-full bg-[#8E78D8]/80"
        :style="{ height: `${hauteur}%` }"
      />
    </div>
    <p class="m-0 text-[13px] text-muted-foreground tabular-nums">
      {{ formaterPosition(son.dureeMs ?? 0) }} · {{ version?.libelle ?? "Aucune version prête" }}
      <template v-if="enCours"> · dans le lecteur du studio</template>
    </p>
  </section>
</template>
