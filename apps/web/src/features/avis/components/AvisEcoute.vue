<script setup lang="ts">
import { computed } from "vue";

import { useCommentaires, useInvite } from "../api/requetes";

import ListeCommentaires from "./ListeCommentaires.vue";
import SondageEcoute from "./SondageEcoute.vue";
import TonAvis from "./TonAvis.vue";

import type { CibleSon, PartageOuvert } from "../types";

/**
 * Écran 1 sous le lecteur (jalon M4) : ton avis, les commentaires des
 * proches et le sondage, selon ce que le partage ouvre (liens hypermédia).
 */
const props = defineProps<{
  jeton: string;
  partage: PartageOuvert;
  son: CibleSon;
  positionMs: number;
  versionId: string;
}>();
const emit = defineEmits<{ chercher: [positionMs: number]; changerVersion: [versionId: string] }>();

const commentairesOuverts = computed(() => props.partage.liens.commentaires !== undefined);
const sondageId = computed(() => props.partage.liens.sondage?.href.split("/").at(-1));

// Sans commentaires ni sondage, rien ne demande d'identité : aucun invité n'est créé.
const invite = useInvite(
  () => props.jeton,
  () => commentairesOuverts.value || sondageId.value !== undefined,
);
const commentaires = useCommentaires(
  () => props.son.id,
  () => commentairesOuverts.value && invite.isSuccess.value,
);
</script>

<template>
  <div class="flex flex-col gap-8">
    <p v-if="invite.isError.value" role="alert" class="m-0 text-sm text-primary-text">
      {{ invite.error.value?.message }}
    </p>

    <template v-if="commentairesOuverts && invite.data.value !== undefined">
      <TonAvis
        :jeton="jeton"
        :son-id="son.id"
        :nom-scene="partage.artiste.nomScene"
        :anonymat-autorise="partage.anonymatAutorise"
        :invite="invite.data.value"
        :position-ms="positionMs"
        :version-id="versionId"
      />
      <ListeCommentaires
        :liste="commentaires.data.value"
        :chargement="commentaires.isPending.value"
        :son="son"
        :position-ms="positionMs"
        @chercher="emit('chercher', $event)"
      />
    </template>

    <SondageEcoute
      v-if="sondageId !== undefined && invite.isSuccess.value"
      :sondage-id="sondageId"
      :son-id="son.id"
      :nom-scene="partage.artiste.nomScene"
      :version-id="versionId"
      @chercher="emit('chercher', $event)"
      @changer-version="emit('changerVersion', $event)"
    />
  </div>
</template>
