<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useRoute } from "vue-router";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

import {
  useAnnulerSuppression,
  useDemanderExport,
  useDemanderSuppression,
  useExport,
} from "../api/requetes";
import { dateLongue } from "../dates";

/**
 * Écran 12, section « Données et compte » (R17) : exporter ses données
 * (lignes 17 et 18) et supprimer son compte, ou annuler (lignes 19 et 20).
 * L'e-mail « données prêtes » ramène ici avec ?export=x_… dans l'adresse.
 */
const props = defineProps<{ suppressionPrevueLe: string | null | undefined }>();

const MOT = "SUPPRIMER";
const classeLigne = "flex flex-wrap items-center gap-3 py-4";

const route = useRoute();
const depuisEmail = typeof route.query.export === "string" ? route.query.export : undefined;
const exportId = ref<string | undefined>(depuisEmail);
const demanderExport = useDemanderExport();
const exportation = useExport(exportId);
const erreurExport = ref<string>();

const statut = computed(() => exportation.data.value?.statut);
const texteExport = computed(() => {
  if (statut.value === "en_preparation") {
    return "Tu recevras un lien de téléchargement par e-mail, valable 7 jours.";
  }
  const expireLe = exportation.data.value?.expireLe;
  if (statut.value === "pret" && expireLe !== undefined) {
    return `Ton archive est prête jusqu’au ${dateLongue(expireLe)}.`;
  }
  if (statut.value === "expire") return "Cette archive a expiré. Tu peux en préparer une autre.";
  return "Ton compte, tes sons, leurs versions, tes projets et tes liens dans une archive ZIP.";
});

async function preparerExport(): Promise<void> {
  if (statut.value === "en_preparation") return;
  erreurExport.value = undefined;
  try {
    const cree = await demanderExport.mutateAsync();
    exportId.value = cree.id;
    annoncer("Export en préparation. Tu recevras un lien de téléchargement par e-mail.");
  } catch (probleme) {
    erreurExport.value =
      probleme instanceof ProblemeApi ? probleme.message : "Impossible de lancer l’export.";
  }
}

const demanderSuppression = useDemanderSuppression();
const annulerSuppression = useAnnulerSuppression();
const panneauOuvert = ref(false);
const confirmation = ref("");
const erreurSuppression = ref<string>();
const verrouille = computed(() => confirmation.value.trim() !== MOT);

async function basculerPanneau(): Promise<void> {
  panneauOuvert.value = !panneauOuvert.value;
  confirmation.value = "";
  erreurSuppression.value = undefined;
  await nextTick();
  document
    .getElementById(panneauOuvert.value ? "confirmation-suppression" : "bouton-suppression")
    ?.focus();
}

async function supprimer(): Promise<void> {
  if (verrouille.value) return;
  try {
    await demanderSuppression.mutateAsync(confirmation.value.trim());
    panneauOuvert.value = false;
    annoncer("Suppression programmée. Tu as 30 jours pour changer d’avis.");
  } catch (probleme) {
    erreurSuppression.value =
      probleme instanceof ProblemeApi ? probleme.message : "La suppression a échoué.";
  }
}

async function annuler(): Promise<void> {
  await annulerSuppression.mutateAsync();
  annoncer("Suppression annulée. Tes liens de partage sont rouverts.");
}
</script>

<template>
  <section
    id="donnees"
    aria-labelledby="titre-donnees"
    class="flex flex-col rounded-[22px] border border-border bg-card px-5 py-2 sm:px-6"
  >
    <h2 id="titre-donnees" class="m-0 pt-3 text-xl font-extrabold">Données et compte</h2>
    <div class="divide-y divide-border">
      <div :class="classeLigne">
        <div class="min-w-0 flex-auto">
          <p id="libelle-export" class="m-0 text-[15px] font-bold">Exporter mes données</p>
          <p class="m-0 text-sm text-muted-foreground">{{ texteExport }}</p>
          <p v-if="erreurExport" role="alert" class="m-0 mt-1 text-sm font-bold text-danger-text">
            {{ erreurExport }}
          </p>
        </div>
        <a
          v-if="statut === 'pret' && exportation.data.value?.url"
          :href="exportation.data.value.url"
          class="inline-flex min-h-11 items-center rounded-[22px] bg-primary px-4 text-sm font-extrabold text-primary-foreground no-underline"
          download
        >
          Télécharger l’archive
        </a>
        <Button
          v-else
          variante="secondaire"
          type="button"
          aria-describedby="libelle-export"
          :aria-disabled="statut === 'en_preparation'"
          :class="statut === 'en_preparation' ? 'opacity-60' : ''"
          @click="preparerExport"
        >
          {{ statut === "en_preparation" ? "Export en préparation…" : "Préparer l’export" }}
        </Button>
      </div>

      <div :class="classeLigne">
        <div class="min-w-0 flex-auto">
          <p class="m-0 text-[15px] font-bold">Supprimer mon compte</p>
          <p class="m-0 text-sm text-muted-foreground">
            <template v-if="props.suppressionPrevueLe">
              Suppression programmée le {{ dateLongue(props.suppressionPrevueLe) }}. Tes liens de
              partage sont coupés d’ici là.
            </template>
            <template v-else>
              Supprime définitivement ton compte, tes sons et tes liens de partage.
            </template>
          </p>
        </div>
        <Button
          v-if="props.suppressionPrevueLe"
          variante="secondaire"
          type="button"
          :disabled="annulerSuppression.isPending.value"
          @click="annuler"
        >
          Annuler la suppression
        </Button>
        <button
          v-else
          id="bouton-suppression"
          type="button"
          :aria-expanded="panneauOuvert"
          aria-controls="panneau-suppression"
          class="min-h-11 rounded-[22px] border border-danger-line bg-danger-soft px-4 text-sm font-bold text-danger-text"
          @click="basculerPanneau"
        >
          Supprimer mon compte
        </button>
        <div
          v-if="panneauOuvert && !props.suppressionPrevueLe"
          id="panneau-suppression"
          role="group"
          aria-labelledby="titre-panneau-suppression"
          class="w-full rounded-2xl border border-danger-line bg-danger-soft p-4"
        >
          <p id="titre-panneau-suppression" class="m-0 text-[15px] font-extrabold">
            Supprimer ton compte et tout ce qu’il contient ?
          </p>
          <p class="m-0 mt-1 mb-3 text-[13px] text-foreground-2">
            Tes sons, leurs versions, les commentaires et tous les liens de partage seront
            supprimés. Tu as 30 jours pour changer d’avis en te reconnectant.
          </p>
          <label for="confirmation-suppression" class="mb-1.5 block text-sm font-bold">
            Pour confirmer, écris {{ MOT }}
          </label>
          <form class="flex flex-wrap gap-2" novalidate @submit.prevent="supprimer">
            <Input
              id="confirmation-suppression"
              v-model="confirmation"
              type="text"
              autocomplete="off"
              maxlength="20"
              class="max-w-80 flex-[1_1_220px]"
              :aria-describedby="erreurSuppression ? 'erreur-suppression' : undefined"
            />
            <Button variante="secondaire" type="button" @click="basculerPanneau">Annuler</Button>
            <button
              type="submit"
              :aria-disabled="verrouille"
              class="min-h-11 rounded-[22px] px-4 text-sm font-extrabold"
              :class="
                verrouille ? 'bg-muted-2 text-muted-foreground' : 'bg-danger-text text-background'
              "
            >
              Supprimer définitivement
            </button>
          </form>
          <p
            v-if="erreurSuppression"
            id="erreur-suppression"
            role="alert"
            class="m-0 mt-2 text-sm font-bold text-danger-text"
          >
            {{ erreurSuppression }}
          </p>
        </div>
      </div>
    </div>
  </section>
</template>
