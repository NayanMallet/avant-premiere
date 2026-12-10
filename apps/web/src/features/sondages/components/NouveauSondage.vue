<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "reka-ui";
import { computed, nextTick, reactive, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

import { useCreerSondage, useSonsPrets } from "../api/requetes";
import { construireSondage, nouvelleOption, OPTIONS_MAX, OPTIONS_MIN } from "../brouillon";

import OptionBrouillon from "./OptionBrouillon.vue";

import type { ErreursSondage, SaisieSondage } from "../brouillon";
import type { BrouillonOption } from "../types";

/** Écran 14, fenêtre « Nouveau sondage » (ligne 67) : 2 à 4 options, versions ou extraits. */
const emit = defineEmits<{ cree: [id: string] }>();

const ouverte = ref(false);
const sons = useSonsPrets();
const creer = useCreerSondage();
const erreurs = ref<ErreursSondage>({});
const erreurServeur = ref<string>();
let prochaineCle = 0;

const saisie = reactive<SaisieSondage>({
  question: "",
  options: [],
  aveugle: false,
  resultatsApresVote: true,
  cloture: "",
});

function reinitialiser(): void {
  saisie.question = "";
  saisie.options = [nouvelleOption(prochaineCle++), nouvelleOption(prochaineCle++)];
  saisie.aveugle = false;
  saisie.resultatsApresVote = true;
  saisie.cloture = "";
  erreurs.value = {};
  erreurServeur.value = undefined;
}
reinitialiser();

function surOuverture(valeur: boolean): void {
  if (valeur) reinitialiser();
  ouverte.value = valeur;
}

function changer(option: BrouillonOption, patch: Partial<BrouillonOption>): void {
  Object.assign(option, patch);
}

async function ajouter(): Promise<void> {
  if (saisie.options.length >= OPTIONS_MAX) return;
  const premiere = saisie.options[0]?.sonId ?? "";
  const option = nouvelleOption(prochaineCle++, premiere);
  option.type = "extrait";
  saisie.options.push(option);
  annoncer(`Option ajoutée : ${String(saisie.options.length)} sur ${String(OPTIONS_MAX)}.`);
  await nextTick();
  document.getElementById(`option-${String(option.cle)}-son`)?.focus();
}

function retirer(cle: number): void {
  saisie.options = saisie.options.filter((option) => option.cle !== cle);
}

const aujourdHui = computed(() => new Date().toISOString().slice(0, 10));
const nombreErreurs = computed(() => Object.keys(erreurs.value).length);

async function signalerErreurs(): Promise<void> {
  const total = nombreErreurs.value;
  annoncer(`${String(total)} erreur${total > 1 ? "s" : ""} à corriger.`);
  await nextTick();
  document.getElementById("resume-erreurs-sondage")?.focus();
}

async function envoyer(): Promise<void> {
  erreurServeur.value = undefined;
  const resultat = construireSondage(saisie);
  if ("erreurs" in resultat) {
    erreurs.value = resultat.erreurs;
    await signalerErreurs();
    return;
  }
  erreurs.value = {};
  try {
    const sondage = await creer.mutateAsync(resultat.corps);
    ouverte.value = false;
    annoncer(`Sondage « ${sondage.question} » créé. Partage-le avec un lien de partage.`);
    emit("cree", sondage.id);
  } catch (probleme) {
    erreurServeur.value =
      probleme instanceof ProblemeApi ? probleme.message : "Le sondage n’a pas pu être créé.";
  }
}

const REGLAGES = [
  {
    cle: "aveugle",
    libelle: "Sondage à l’aveugle",
    detail: "Les options s’affichent en lettres, dans un ordre propre à chaque proche.",
  },
  {
    cle: "resultatsApresVote",
    libelle: "Résultats visibles après le vote",
    detail: "Sinon, toi seul vois les résultats.",
  },
] as const;
</script>

<template>
  <DialogRoot :open="ouverte" @update:open="surOuverture">
    <DialogTrigger as-child>
      <Button type="button">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nouveau sondage
      </Button>
    </DialogTrigger>
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-40 bg-black/60" />
      <DialogContent
        class="fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[min(640px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto rounded-3xl border border-input bg-background p-6 text-foreground"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <DialogTitle class="m-0 text-2xl font-extrabold tracking-[-0.03em]">
              Nouveau sondage
            </DialogTitle>
            <DialogDescription class="mt-1 mb-0 text-sm text-foreground-2">
              Fais départager deux à quatre versions ou extraits de tes sons.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Fermer sans créer"
            class="flex size-11 shrink-0 items-center justify-center rounded-[22px] text-foreground-2 hover:bg-muted"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </DialogClose>
        </div>

        <p
          v-if="nombreErreurs > 0"
          id="resume-erreurs-sondage"
          tabindex="-1"
          role="alert"
          class="m-0 rounded-xl bg-primary-soft p-3 text-sm font-bold text-primary-text"
        >
          {{ nombreErreurs }} erreur{{ nombreErreurs > 1 ? "s" : "" }} à corriger avant de créer le
          sondage.
        </p>

        <form class="flex flex-col gap-5" novalidate @submit.prevent="envoyer">
          <div>
            <label
              for="question-sondage"
              class="mb-1.5 block text-[13px] font-bold text-foreground-2"
            >
              Question <span aria-hidden="true">*</span><span class="sr-only"> (obligatoire)</span>
            </label>
            <Input
              id="question-sondage"
              v-model="saisie.question"
              maxlength="140"
              placeholder="Quel mix préfères-tu ?"
              :aria-invalid="erreurs.question !== undefined"
              aria-describedby="question-sondage-message"
            />
            <p
              id="question-sondage-message"
              class="mt-1.5 mb-0 text-xs"
              :class="
                erreurs.question === undefined ? 'text-muted-foreground' : 'text-primary-text'
              "
            >
              {{ erreurs.question ?? "140 caractères au plus." }}
            </p>
          </div>

          <div class="flex flex-col gap-3">
            <OptionBrouillon
              v-for="(option, index) in saisie.options"
              :key="option.cle"
              :option="option"
              :index="index"
              :sons="sons.data.value ?? []"
              :erreurs="erreurs"
              :peut-retirer="saisie.options.length > OPTIONS_MIN"
              @changer="changer(option, $event)"
              @retirer="retirer(option.cle)"
            />
            <Button
              v-if="saisie.options.length < OPTIONS_MAX"
              type="button"
              variante="secondaire"
              class="self-start"
              @click="ajouter"
            >
              Ajouter une option
              <span class="font-medium text-muted-foreground">
                · {{ saisie.options.length }} sur {{ OPTIONS_MAX }}
              </span>
            </Button>
          </div>

          <div class="flex flex-col gap-2">
            <div
              v-for="reglage in REGLAGES"
              :key="reglage.cle"
              class="flex items-center justify-between gap-4 rounded-2xl bg-muted p-3"
            >
              <span class="flex flex-col">
                <span :id="`reglage-${reglage.cle}`" class="text-sm font-bold">
                  {{ reglage.libelle }}
                </span>
                <span class="text-xs text-muted-foreground">{{ reglage.detail }}</span>
              </span>
              <button
                type="button"
                role="switch"
                :aria-checked="saisie[reglage.cle]"
                :aria-labelledby="`reglage-${reglage.cle}`"
                class="relative h-[30px] w-[50px] shrink-0 rounded-[15px] transition-colors"
                :class="saisie[reglage.cle] ? 'bg-primary' : 'bg-muted-2'"
                @click="saisie[reglage.cle] = !saisie[reglage.cle]"
              >
                <span
                  aria-hidden="true"
                  class="absolute top-[3px] left-[3px] size-6 rounded-full bg-white transition-transform"
                  :class="saisie[reglage.cle] ? 'translate-x-5' : ''"
                />
              </button>
            </div>
          </div>

          <div>
            <label
              for="cloture-sondage"
              class="mb-1.5 block text-[13px] font-bold text-foreground-2"
            >
              Clôture du sondage
            </label>
            <Input
              id="cloture-sondage"
              v-model="saisie.cloture"
              type="date"
              :min="aujourdHui"
              aria-describedby="cloture-sondage-message"
            />
            <p id="cloture-sondage-message" class="mt-1.5 mb-0 text-xs text-muted-foreground">
              Facultatif : sans date, tu le clos toi-même.
            </p>
          </div>

          <p v-if="erreurServeur !== undefined" role="alert" class="m-0 text-sm text-primary-text">
            {{ erreurServeur }}
          </p>

          <div class="flex justify-end gap-2">
            <DialogClose as-child>
              <Button type="button" variante="secondaire">Annuler</Button>
            </DialogClose>
            <Button type="submit" :disabled="creer.isPending.value">Créer le sondage</Button>
          </div>
        </form>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
