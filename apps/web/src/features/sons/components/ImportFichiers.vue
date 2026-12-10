<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

import { useImporterSon } from "../api/requetes";
import {
  EXTENSIONS_AUDIO,
  formaterTaille,
  refusFichierAudio,
  titreDepuisFichier,
  typeAudio,
} from "../format";

/**
 * Écran 7, étape 1 : choisir ou glisser des fichiers. Chaque fichier devient
 * un son privé ; les envois partent un par un, en flux, et la conversion se
 * fait ensuite en arrière-plan (ADR 0013).
 */
const emit = defineEmits<{ continuer: [sonIds: string[]] }>();

type Etat = "attente" | "envoi" | "envoye" | "refuse";

interface Envoi {
  readonly cle: number;
  readonly fichier: File;
  etat: Etat;
  message?: string | undefined;
  sonId?: string | undefined;
}

const envois = ref<Envoi[]>([]);
const survol = ref(false);
const selecteur = ref<HTMLInputElement>();
const importer = useImporterSon();
let compteur = 0;
let fileEnCours: Promise<void> = Promise.resolve();

const enCours = computed(() =>
  envois.value.some((envoi) => envoi.etat === "attente" || envoi.etat === "envoi"),
);
const reussis = computed(() =>
  envois.value.flatMap((envoi) => (envoi.sonId === undefined ? [] : [envoi.sonId])),
);
const resume = computed(() => {
  const refuses = envois.value.filter((envoi) => envoi.etat === "refuse").length;
  const parts = [`${String(reussis.value.length)} envoyé${reussis.value.length > 1 ? "s" : ""}`];
  if (refuses > 0) parts.push(`${String(refuses)} refusé${refuses > 1 ? "s" : ""}`);
  return parts.join(" · ");
});

async function envoyer(envoi: Envoi): Promise<void> {
  const type = typeAudio(envoi.fichier);
  if (type === undefined) return;
  envoi.etat = "envoi";
  try {
    const son = await importer.mutateAsync({
      titre: titreDepuisFichier(envoi.fichier.name),
      fichier: envoi.fichier,
      type,
    });
    envoi.etat = "envoye";
    envoi.sonId = son.id;
    annoncer(`${envoi.fichier.name} envoyé.`);
  } catch (erreur) {
    envoi.etat = "refuse";
    envoi.message = erreur instanceof ProblemeApi ? erreur.message : "L'envoi a échoué. Réessaie.";
    annoncer(`${envoi.fichier.name} refusé : ${envoi.message}`);
  }
}

function ajouter(fichiers: FileList | null | undefined): void {
  for (const fichier of fichiers ?? []) {
    const refus = refusFichierAudio(fichier);
    compteur += 1;
    envois.value.push({
      cle: compteur,
      fichier,
      etat: refus === undefined ? "attente" : "refuse",
      message: refus,
    });
    // Le tableau réactif renvoie un proxy : c'est lui qu'on modifie pour mettre l'écran à jour.
    const envoi = envois.value.at(-1);
    if (refus === undefined && envoi !== undefined) {
      fileEnCours = fileEnCours.then(() => envoyer(envoi));
    }
  }
  if (selecteur.value !== undefined) selecteur.value.value = "";
}

function deposer(evenement: DragEvent): void {
  survol.value = false;
  ajouter(evenement.dataTransfer?.files);
}

const LIBELLES: Readonly<Record<Etat, string>> = {
  attente: "En attente",
  envoi: "Envoi…",
  envoye: "Envoyé, préparation de l'écoute",
  refuse: "Refusé",
};
</script>

<template>
  <section aria-labelledby="titre-import" class="flex flex-col gap-6">
    <div>
      <h1 id="titre-import" class="m-0 text-4xl leading-10 font-extrabold tracking-[-0.035em]">
        Importe tes sons.
      </h1>
      <p class="mt-2 mb-0 max-w-prose text-[15px] leading-[22px] text-foreground-2">
        WAV, FLAC, AIFF ou MP3, jusqu’à 200 Mo par fichier. Les WAV et FLAC sont gardés en qualité
        studio. Tout reste privé tant que tu ne crées pas de partage.
      </p>
    </div>

    <!-- eslint-disable-next-line vuejs-accessibility/no-static-element-interactions -- le glisser-déposer double le bouton « Choisir des fichiers », accessible au clavier. -->
    <div
      class="flex flex-col items-center gap-3 rounded-[20px] border-2 border-dashed p-8 text-center"
      :class="survol ? 'border-primary bg-primary-soft' : 'border-input bg-card'"
      @dragover.prevent="survol = true"
      @dragleave="survol = false"
      @drop.prevent="deposer"
    >
      <p class="m-0 text-lg font-extrabold">Glisse tes fichiers ici</p>
      <p class="m-0 text-sm text-muted-foreground">
        Un son ou plusieurs : tu complètes les infos juste après.
      </p>
      <input
        id="fichiers-audio"
        ref="selecteur"
        type="file"
        multiple
        :accept="EXTENSIONS_AUDIO"
        class="peer sr-only"
        @change="ajouter(($event.target as HTMLInputElement).files)"
      />
      <label
        for="fichiers-audio"
        class="inline-flex min-h-12 cursor-pointer items-center rounded-3xl bg-primary px-[22px] text-[15px] font-extrabold text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:brightness-105"
      >
        Choisir des fichiers
      </label>
    </div>

    <div v-if="envois.length > 0" class="flex flex-col gap-3">
      <h2 class="m-0 text-lg font-extrabold">
        En cours d’import <span class="text-sm font-bold text-muted-foreground">{{ resume }}</span>
      </h2>
      <ul class="m-0 flex list-none flex-col gap-2 p-0" aria-label="Fichiers importés">
        <li
          v-for="envoi in envois"
          :key="envoi.cle"
          class="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3"
        >
          <span class="min-w-0">
            <span class="block truncate font-bold">{{ envoi.fichier.name }}</span>
            <span class="block text-xs text-muted-foreground">
              {{ formaterTaille(envoi.fichier.size) }}
            </span>
          </span>
          <span
            class="text-sm font-bold"
            :class="{
              'text-primary-text': envoi.etat === 'refuse',
              'text-success-text': envoi.etat === 'envoye',
              'text-foreground-2': envoi.etat === 'attente' || envoi.etat === 'envoi',
            }"
          >
            {{ LIBELLES[envoi.etat]
            }}<template v-if="envoi.message"> : {{ envoi.message }}</template>
          </span>
        </li>
      </ul>
      <div class="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          :disabled="enCours || reussis.length === 0"
          @click="emit('continuer', reussis)"
        >
          Continuer : infos des sons
        </Button>
        <span v-if="enCours" class="text-sm text-muted-foreground">
          Garde cette page ouverte jusqu’à la fin des envois.
        </span>
      </div>
    </div>
  </section>
</template>
