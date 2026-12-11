<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";

import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useCiblesDuStudio, useTousLesPartages } from "../api/requetes";
import { LIBELLES_STATUT, urlPartage } from "../format";

import ActionsLien from "./ActionsLien.vue";
import CopierLien from "./CopierLien.vue";
import PanneauPartages from "./PanneauPartages.vue";

import type { CibleLien } from "../types";

/**
 * La page « Partages » du studio : tous les liens de l'artiste, nommés d'après
 * leur son ou leur projet, et « Créer un partage » (écran 4) pour l'un ou l'autre.
 */
const partages = useTousLesPartages();
const cibles = useCiblesDuStudio();

interface Nommee {
  readonly titre: string;
  readonly pochetteUrl: string | null;
  readonly pret: boolean;
  readonly vers: string;
}

const parCible = computed(() => {
  const noms = new Map<string, Nommee>();
  for (const son of cibles.data.value?.sons ?? []) {
    noms.set(son.id, {
      titre: son.titre,
      pochetteUrl: son.pochetteUrl,
      pret: son.statut === "pret",
      vers: `/sons/${son.id}`,
    });
  }
  for (const projet of cibles.data.value?.projets ?? []) {
    noms.set(projet.id, {
      titre: projet.titre,
      pochetteUrl: projet.pochetteUrl,
      pret: projet.sons > 0,
      vers: `/projets/${projet.id}`,
    });
  }
  return noms;
});

const boite = ref<HTMLDialogElement | null>(null);
const type = ref<CibleLien["type"]>("son");
const choisi = ref("");
const choix = computed(() =>
  type.value === "son" ? (cibles.data.value?.sons ?? []) : (cibles.data.value?.projets ?? []),
);
const cible = computed<CibleLien | undefined>(() =>
  choisi.value === "" ? undefined : { type: type.value, id: choisi.value },
);

async function ouvrir(preselection?: string): Promise<void> {
  choisi.value = preselection ?? choix.value[0]?.id ?? "";
  await nextTick();
  const dialogue = boite.value;
  if (dialogue === null) return;
  if (typeof dialogue.showModal === "function") dialogue.showModal();
  else dialogue.setAttribute("open", "");
}

function changerType(nouveau: CibleLien["type"]): void {
  type.value = nouveau;
  choisi.value = choix.value[0]?.id ?? "";
}

function fermer(): void {
  boite.value?.close();
}

// « Partager » depuis la liste des sons : /partages?son=… ou ?projet=… ouvre la fenêtre.
const route = useRoute();
const demandee = computed((): CibleLien | null => {
  const { son, projet } = route.query;
  if (typeof son === "string") return { type: "son", id: son };
  if (typeof projet === "string") return { type: "projet", id: projet };
  return null;
});
let dejaOuverte = false;
watch(
  () => cibles.data.value,
  async (donnees) => {
    if (dejaOuverte || donnees === undefined || demandee.value === null) return;
    dejaOuverte = true;
    type.value = demandee.value.type;
    await ouvrir(demandee.value.id);
  },
  { immediate: true },
);
</script>

<template>
  <div class="flex flex-col gap-6">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="m-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em]">Partages</h1>
        <p class="m-0 mt-1 max-w-prose text-[15px] text-foreground-2">
          Chaque lien est privé : seules les personnes qui l’ont reçu peuvent écouter.
        </p>
      </div>
      <Button type="button" :disabled="cibles.isPending.value" @click="ouvrir()">
        <Icone nom="plus" /> Créer un partage
      </Button>
    </header>

    <p v-if="partages.isPending.value" role="status" class="m-0 text-foreground-2">
      Chargement des liens…
    </p>
    <p v-else-if="partages.isError.value" role="alert" class="m-0 text-primary-text">
      {{ partages.error.value?.message }}
    </p>
    <p
      v-else-if="(partages.data.value?.elements.length ?? 0) === 0"
      class="m-0 rounded-[22px] border border-dashed border-input bg-card p-6 text-[15px] text-foreground-2"
    >
      Aucun lien pour l’instant. Crée-en un pour faire écouter un son ou tout un projet à tes
      proches.
    </p>
    <ul v-else class="m-0 flex list-none flex-col gap-2 p-0">
      <li
        v-for="(partage, index) in partages.data.value?.elements"
        :key="partage.jeton"
        class="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[18px] border border-border bg-card p-3.5"
      >
        <Pochette
          :graine="partage.cible.id"
          :url="parCible.get(partage.cible.id)?.pochetteUrl ?? null"
          class="size-12 shrink-0 rounded-[10px]"
        />
        <div class="flex min-w-[180px] flex-[1_1_200px] flex-col">
          <RouterLink
            :to="parCible.get(partage.cible.id)?.vers ?? '/partages'"
            class="text-[15px] font-bold text-foreground no-underline hover:underline"
          >
            {{ parCible.get(partage.cible.id)?.titre ?? "Cible introuvable" }}
          </RouterLink>
          <span class="text-[13px] text-muted-foreground tabular-nums">
            {{ partage.cible.type === "son" ? "Son" : "Projet" }} ·
            {{ LIBELLES_STATUT[partage.statut] }} · {{ partage.ecoutesUtilisees }}
            {{ partage.ecoutesUtilisees > 1 ? "écoutes" : "écoute" }}
          </span>
        </div>
        <div class="min-w-[260px] flex-[2_1_320px]">
          <CopierLien
            :url="urlPartage(partage.jeton)"
            :etiquette="`Lien ${String(index + 1)} : ${parCible.get(partage.cible.id)?.titre ?? ''}`"
          />
        </div>
        <ActionsLien
          :jeton="partage.jeton"
          :statut="partage.statut"
          :nom="`le lien ${String(index + 1)} : ${parCible.get(partage.cible.id)?.titre ?? ''}`"
          :nature="partage.cible.type === 'son' ? 'son' : 'projet'"
        />
      </li>
    </ul>

    <dialog
      ref="boite"
      aria-labelledby="titre-creer-partage"
      class="m-auto max-h-[calc(100dvh-48px)] w-[min(640px,calc(100%-48px))] overflow-y-auto rounded-3xl border border-input bg-background p-0 text-foreground backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      @cancel.prevent="fermer"
    >
      <div class="flex flex-col gap-5 px-6 pt-5.5 pb-6">
        <div class="flex items-start gap-3">
          <div class="flex-auto">
            <h2 id="titre-creer-partage" class="m-0 text-[22px] font-extrabold">
              Créer un partage
            </h2>
            <p class="m-0 text-sm text-foreground-2">
              Choisis ce que tes proches vont écouter, et à quelles conditions.
            </p>
          </div>
          <Button variante="secondaire" type="button" @click="fermer">Fermer</Button>
        </div>

        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Que veux-tu partager ?</legend>
          <div class="grid grid-cols-2 gap-2">
            <label
              v-for="option in [
                { valeur: 'son', titre: 'Son', aide: 'Un son, un lien' },
                { valeur: 'projet', titre: 'Projet', aide: 'Tout l’EP, dans l’ordre' },
              ] as const"
              :key="option.valeur"
              class="relative flex cursor-pointer flex-col rounded-[14px] border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
              :class="type === option.valeur ? '' : 'border-input'"
            >
              <input
                type="radio"
                name="type-partage"
                :value="option.valeur"
                :checked="type === option.valeur"
                class="absolute inset-0 cursor-pointer opacity-0"
                @change="changerType(option.valeur)"
              />
              <span class="text-[15px] font-bold">{{ option.titre }}</span>
              <span class="text-xs text-muted-foreground">{{ option.aide }}</span>
            </label>
          </div>
        </fieldset>

        <label class="flex flex-col gap-1.5 text-sm font-bold">
          {{ type === "son" ? "Son à partager" : "Projet à partager" }}
          <select
            v-model="choisi"
            class="h-12 rounded-xl border border-input bg-muted px-3 text-[15px] font-normal"
          >
            <option v-for="element in choix" :key="element.id" :value="element.id">
              {{ element.titre }}
            </option>
          </select>
        </label>
        <p v-if="choix.length === 0" class="m-0 text-sm text-foreground-2">
          {{
            type === "son"
              ? "Importe d’abord un son pour pouvoir le partager."
              : "Crée d’abord un projet pour pouvoir le partager."
          }}
        </p>

        <PanneauPartages
          v-if="cible"
          :key="`${cible.type}-${cible.id}`"
          :cible="cible"
          :titre="parCible.get(cible.id)?.titre ?? ''"
          :pret="parCible.get(cible.id)?.pret ?? false"
        />
      </div>
    </dialog>
  </div>
</template>
