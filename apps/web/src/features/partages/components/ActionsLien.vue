<script setup lang="ts">
import { ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

import { useRevoquerPartage, useSupprimerPartage } from "../api/requetes";

import type { Partage } from "../types";

/**
 * Ce que l'artiste peut faire d'un lien : le désactiver tant qu'il donne
 * accès (ligne 58), puis le supprimer de sa liste (ligne 87). Supprimer se
 * confirme sur place : les écoutes du lien restent dans les statistiques.
 */
const props = defineProps<{
  jeton: string;
  statut: Partage["statut"];
  /** Fin du nom accessible des boutons, par exemple « le lien de partage 2 ». */
  nom: string;
  nature: "son" | "projet";
}>();

const revoquer = useRevoquerPartage();
const supprimer = useSupprimerPartage();
const confirmation = ref(false);
const erreur = ref<string>();

function messageDe(probleme: unknown, repli: string): string {
  return probleme instanceof ProblemeApi ? probleme.message : repli;
}

async function desactiver(): Promise<void> {
  erreur.value = undefined;
  try {
    await revoquer.mutateAsync(props.jeton);
    annoncer(`Lien désactivé : il ne donne plus accès au ${props.nature}.`);
  } catch (probleme) {
    erreur.value = messageDe(probleme, "La désactivation a échoué.");
  }
}

async function confirmer(): Promise<void> {
  erreur.value = undefined;
  try {
    await supprimer.mutateAsync(props.jeton);
    annoncer("Lien supprimé. Ses écoutes restent dans tes statistiques.");
  } catch (probleme) {
    erreur.value = messageDe(probleme, "La suppression a échoué.");
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <Button
      v-if="statut === 'actif'"
      variante="lien"
      type="button"
      :aria-label="`Désactiver ${nom}`"
      :disabled="revoquer.isPending.value"
      @click="desactiver()"
    >
      Désactiver
    </Button>
    <Button
      v-else-if="!confirmation"
      variante="lien"
      type="button"
      :aria-label="`Supprimer ${nom}`"
      @click="confirmation = true"
    >
      Supprimer
    </Button>
    <div
      v-else
      role="group"
      :aria-label="`Supprimer ${nom} ?`"
      class="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-muted px-3 py-2"
    >
      <span class="text-[13px] text-foreground-2">
        Il disparaît de ta liste ; ses écoutes restent dans tes statistiques.
      </span>
      <Button
        variante="lien"
        type="button"
        :disabled="supprimer.isPending.value"
        @click="confirmer()"
      >
        Confirmer la suppression
      </Button>
      <Button variante="lien" type="button" class="text-foreground-2" @click="confirmation = false">
        Annuler
      </Button>
    </div>
    <p v-if="erreur" role="alert" class="m-0 text-[13px] text-primary-text">{{ erreur }}</p>
  </div>
</template>
