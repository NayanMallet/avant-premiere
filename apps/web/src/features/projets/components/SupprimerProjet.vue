<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from "vue";
import { useRouter } from "vue-router";

import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

import { useProjet, useSupprimerProjet } from "../api/requetes";

/** Ligne 47 : supprimer un projet en deux temps ; ses sons restent dans la bibliothèque. */
const props = defineProps<{ projetId: string }>();
const routeur = useRouter();
const projet = useProjet(() => props.projetId);
const titre = computed(() => projet.data.value?.titre ?? "");
const supprimer = useSupprimerProjet();
const confirmation = ref(false);
const erreur = ref<string>();
const boutonConfirmer = useTemplateRef<{ $el: HTMLElement }>("confirmer");

async function demander(): Promise<void> {
  confirmation.value = true;
  await nextTick();
  boutonConfirmer.value?.$el.focus();
}

async function confirmer(): Promise<void> {
  erreur.value = undefined;
  try {
    await supprimer.mutateAsync(props.projetId);
    annoncer(`Projet « ${titre.value} » supprimé. Ses sons restent dans ta bibliothèque.`);
    await routeur.push("/projets");
  } catch (cause) {
    erreur.value = cause instanceof Error ? cause.message : "La suppression a échoué.";
  }
}
</script>

<template>
  <section
    v-if="projet.data.value"
    aria-labelledby="titre-suppression"
    class="flex flex-col gap-3 rounded-[22px] border border-border p-4"
  >
    <h2 id="titre-suppression" class="m-0 text-base font-extrabold">Supprimer le projet</h2>
    <p class="m-0 text-sm text-foreground-2">
      Le projet et sa tracklist disparaissent ; tes sons et leurs statistiques restent.
    </p>
    <div class="flex flex-wrap gap-3">
      <Button v-if="!confirmation" type="button" variante="secondaire" @click="demander">
        Supprimer « {{ titre }} »
      </Button>
      <template v-else>
        <Button
          ref="confirmer"
          type="button"
          :disabled="supprimer.isPending.value"
          @click="confirmer"
        >
          Oui, supprimer le projet
        </Button>
        <Button type="button" variante="secondaire" @click="confirmation = false">
          Garder le projet
        </Button>
      </template>
    </div>
    <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
  </section>
</template>
