<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";

import { useVerrou } from "../api/requetes";

import type { Projet, SonDuProjet } from "../types";

/** Écran 2 : la tracklist (les sons retenus, dans l'ordre), à valider puis verrouiller (R8). */
const props = defineProps<{ projet: Projet; sons: readonly SonDuProjet[] }>();

const verrou = useVerrou();
const erreur = ref<string>();

const retenus = computed(() => {
  const titres = new Map(props.sons.map((son) => [son.sonId, son.titre]));
  return (props.projet.tracklist ?? []).map((sonId) => ({ sonId, titre: titres.get(sonId) ?? "" }));
});
const restantes = computed(() =>
  props.projet.placesVisees === undefined ? null : props.projet.placesVisees - retenus.value.length,
);

async function basculer(valider: boolean): Promise<void> {
  erreur.value = undefined;
  try {
    await verrou.mutateAsync({ id: props.projet.id, valider });
    annoncer(valider ? "Tracklist validée : elle est verrouillée." : "Tracklist déverrouillée.");
  } catch (probleme) {
    erreur.value = probleme instanceof ProblemeApi ? probleme.message : "L’action a échoué.";
  }
}
</script>

<template>
  <section
    aria-labelledby="titre-tracklist"
    class="flex flex-col gap-3 rounded-[22px] border border-border bg-card p-5"
  >
    <h2 id="titre-tracklist" class="m-0 flex items-center gap-2 text-xl font-extrabold">
      Tracklist
      <span v-if="projet.valide" class="inline-flex items-center gap-1 text-sm text-primary-text">
        <Icone nom="cadenas" :taille="16" /> (verrouillée)
      </span>
    </h2>
    <p class="m-0 text-sm text-foreground-2 tabular-nums">
      {{ retenus.length }} {{ retenus.length > 1 ? "sons retenus" : "son retenu" }}
      <template v-if="restantes !== null && restantes > 0">
        · {{ restantes }} {{ restantes > 1 ? "places libres" : "place libre" }}
      </template>
    </p>
    <ol v-if="retenus.length > 0" class="m-0 flex flex-col gap-1.5 pl-6">
      <li v-for="son in retenus" :key="son.sonId" class="font-bold">{{ son.titre }}</li>
    </ol>
    <p v-else class="m-0 text-sm text-foreground-2">
      Aucun son retenu : choisis « Retenu » dans le classement.
    </p>

    <div v-if="projet.valide" class="flex flex-col gap-2">
      <p class="m-0 text-sm font-bold">Tracklist validée : ordre et décisions sont figés.</p>
      <Button
        variante="secondaire"
        type="button"
        :disabled="verrou.isPending.value"
        @click="basculer(false)"
      >
        Déverrouiller
      </Button>
    </div>
    <Button
      v-else
      type="button"
      :disabled="retenus.length === 0 || verrou.isPending.value"
      @click="basculer(true)"
    >
      Valider la tracklist
    </Button>
    <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
  </section>
</template>
