<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { formaterPosition, positionParlee } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import { Input } from "@/shared/ui/input";

import { useChoisirIdentite, useCommenter } from "../api/requetes";

import type { ChoixIdentite, Invite } from "../types";

/**
 * Écran 1, « Ton avis » : choisir comment apparaître (jamais présélectionné,
 * R15), puis commenter l'instant écouté (ligne 65).
 */
const props = defineProps<{
  jeton: string;
  sonId: string;
  nomScene: string;
  anonymatAutorise: boolean;
  invite: Invite;
  positionMs: number;
  versionId: string;
}>();

const choisir = useChoisirIdentite(() => props.jeton);
const commenter = useCommenter(() => props.sonId);

const choix = ref<ChoixIdentite>();
const prenom = ref("");
const texte = ref("");
/** Le moment commenté : épinglé à la première lettre, pour ne pas glisser pendant l'écriture. */
const epinglee = ref<number>();
const erreurs = ref<{ identite?: string; prenom?: string; texte?: string }>({});

watch(
  () => props.invite,
  (invite) => {
    if (invite.anonyme === true) choix.value = "anonyme";
    else if (invite.prenom !== null) choix.value = "prenom";
    prenom.value = invite.prenom ?? "";
  },
  { immediate: true },
);

const moment = computed(() => epinglee.value ?? props.positionMs);

function surSaisie(): void {
  if (texte.value === "") epinglee.value = undefined;
  else epinglee.value ??= props.positionMs;
}

function valider(): boolean {
  const trouvees: typeof erreurs.value = {};
  if (choix.value === undefined)
    trouvees.identite = `Choisis comment apparaître auprès de ${props.nomScene}.`;
  if (choix.value === "prenom" && prenom.value.trim() === "")
    trouvees.prenom = "Indique ton prénom, ou choisis l’anonymat.";
  if (texte.value.trim() === "") trouvees.texte = "Écris ton commentaire avant de le publier.";
  erreurs.value = trouvees;
  return Object.keys(trouvees).length === 0;
}

/** Le choix n'est envoyé que s'il change ce que l'appareil a déjà dit. */
async function enregistrerIdentite(): Promise<void> {
  const { invite } = props;
  if (choix.value === "anonyme") {
    if (invite.anonyme !== true) await choisir.mutateAsync({ anonyme: true });
    return;
  }
  const nom = prenom.value.trim();
  if (invite.anonyme !== false || invite.prenom !== nom)
    await choisir.mutateAsync({ prenom: nom, anonyme: false });
}

function signaler(probleme: unknown): void {
  if (!(probleme instanceof ProblemeApi)) {
    erreurs.value = { texte: "Le commentaire n’a pas pu partir. Réessaie." };
    return;
  }
  erreurs.value = {
    ...(probleme.champs.prenom === undefined ? {} : { prenom: probleme.champs.prenom }),
    texte: probleme.champs.texte ?? probleme.message,
  };
}

async function publier(): Promise<void> {
  if (!valider()) return;
  const positionMs = moment.value;
  try {
    await enregistrerIdentite();
    await commenter.mutateAsync({ positionMs, versionId: props.versionId, texte: texte.value });
  } catch (probleme) {
    signaler(probleme);
    return;
  }
  texte.value = "";
  epinglee.value = undefined;
  annoncer(`Commentaire publié à ${positionParlee(positionMs)}.`);
}

const aideIdentite = computed(
  () =>
    erreurs.value.identite ??
    (props.anonymatAutorise
      ? "Ton prénom aide l’artiste à te reconnaître. L’anonymat reste possible."
      : `${props.nomScene} demande d’apparaître sous ton prénom sur ce lien.`),
);
const occupe = computed(() => choisir.isPending.value || commenter.isPending.value);
</script>

<template>
  <section aria-labelledby="titre-avis" class="flex flex-col gap-3">
    <h2 id="titre-avis" class="m-0 text-xl leading-[26px] font-extrabold tracking-[-0.025em]">
      Ton avis
    </h2>

    <fieldset
      class="m-0 min-w-0 rounded-2xl border border-border bg-card p-2.5"
      aria-describedby="aide-identite"
      :aria-invalid="erreurs.identite !== undefined"
    >
      <legend class="float-left mb-2 w-full px-1 text-[13px] leading-[18px] text-foreground-2">
        Comment veux-tu apparaître auprès de {{ nomScene }} ?
      </legend>
      <div class="clear-both grid grid-cols-2 gap-1 rounded-[13px] bg-muted p-[3px]">
        <label
          class="relative flex min-h-10 cursor-pointer items-center justify-center rounded-[10px] text-sm font-bold text-foreground-2 has-[:checked]:bg-inverse has-[:checked]:text-inverse-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
        >
          <input
            v-model="choix"
            type="radio"
            name="identite"
            value="prenom"
            class="absolute inset-0 m-0 cursor-pointer opacity-0"
          />
          Sous ton prénom
        </label>
        <label
          v-if="anonymatAutorise"
          class="relative flex min-h-10 cursor-pointer items-center justify-center rounded-[10px] text-sm font-bold text-foreground-2 has-[:checked]:bg-inverse has-[:checked]:text-inverse-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
        >
          <input
            v-model="choix"
            type="radio"
            name="identite"
            value="anonyme"
            class="absolute inset-0 m-0 cursor-pointer opacity-0"
          />
          En anonyme
        </label>
      </div>
      <div v-if="choix === 'prenom'" class="px-0.5 pt-2.5">
        <label for="prenom-avis" class="mb-1.5 block text-[13px] font-bold text-foreground-2">
          Ton prénom
        </label>
        <Input
          id="prenom-avis"
          v-model="prenom"
          type="text"
          autocomplete="given-name"
          maxlength="50"
          :aria-invalid="erreurs.prenom !== undefined"
          aria-describedby="prenom-avis-message"
        />
        <p
          id="prenom-avis-message"
          class="mt-1.5 mb-0 text-xs"
          :class="erreurs.prenom === undefined ? 'text-muted-foreground' : 'text-primary-text'"
        >
          {{ erreurs.prenom ?? `Seul ce prénom sera montré à ${nomScene} et à ses proches.` }}
        </p>
      </div>
      <p
        id="aide-identite"
        class="clear-both mx-1 mt-2 mb-0 text-xs"
        :class="erreurs.identite === undefined ? 'text-muted-foreground' : 'text-primary-text'"
      >
        {{ aideIdentite }}
      </p>
    </fieldset>

    <form
      class="flex h-[54px] items-center gap-1.5 rounded-[27px] border border-input bg-muted py-0 pr-1 pl-[7px]"
      novalidate
      @submit.prevent="publier"
    >
      <span
        aria-hidden="true"
        class="inline-flex h-8 shrink-0 items-center rounded-2xl bg-primary-soft px-2.5 text-[13px] font-bold text-primary-text tabular-nums"
      >
        {{ formaterPosition(moment) }}
      </span>
      <input
        id="commentaire-avis"
        v-model="texte"
        type="text"
        maxlength="500"
        :placeholder="`Commenter à ${formaterPosition(moment)}`"
        :aria-label="`Commentaire à ${positionParlee(moment)}`"
        :aria-invalid="erreurs.texte !== undefined"
        aria-describedby="commentaire-avis-message"
        class="h-11 min-w-0 flex-auto border-0 bg-transparent px-1 text-base text-foreground outline-none"
        @input="surSaisie"
      />
      <button
        type="submit"
        aria-label="Publier le commentaire"
        :disabled="occupe"
        class="flex size-11 shrink-0 items-center justify-center rounded-[22px] bg-primary text-primary-foreground disabled:bg-muted-2"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m5 12 7-7 7 7" />
          <path d="M12 19V5" />
        </svg>
      </button>
    </form>
    <p
      id="commentaire-avis-message"
      class="mx-2 -mt-1 mb-0 text-xs"
      :class="erreurs.texte === undefined ? 'text-muted-foreground' : 'text-primary-text'"
    >
      {{ erreurs.texte ?? "Ton commentaire s’accroche au moment écouté, sur la version en cours." }}
    </p>
  </section>
</template>
