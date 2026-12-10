<script setup lang="ts">
import { computed } from "vue";

import { Input } from "@/shared/ui/input";

import { useVersionsDuSon } from "../api/requetes";
import { LETTRES } from "../brouillon";

import type { BrouillonOption } from "../types";

/** Une option de « Nouveau sondage » : une version d'un son, ou un extrait (début, fin). */
const props = defineProps<{
  option: BrouillonOption;
  index: number;
  sons: readonly { id: string; titre: string }[];
  erreurs: Readonly<Record<string, string>>;
  peutRetirer: boolean;
}>();
const emit = defineEmits<{ changer: [patch: Partial<BrouillonOption>]; retirer: [] }>();

const versions = useVersionsDuSon(() => props.option.sonId);
const pretes = computed(() =>
  (versions.data.value?.elements ?? []).filter((version) => version.statut === "pret"),
);

const lettre = computed(() => LETTRES[props.index] ?? "");
const id = (nom: string) => `option-${String(props.option.cle)}-${nom}`;
const erreur = (nom: string) => props.erreurs[`${nom}-${String(props.option.cle)}`];

function choisirSon(evenement: Event): void {
  const sonId = (evenement.target as HTMLSelectElement).value;
  emit("changer", { sonId, versionId: "", libelleVersion: "" });
}

function choisirVersion(evenement: Event): void {
  const versionId = (evenement.target as HTMLSelectElement).value;
  const libelle = pretes.value.find((version) => version.id === versionId)?.libelle ?? "";
  emit("changer", { versionId, libelleVersion: libelle });
}

const CHAMP_SELECT =
  "h-12 w-full appearance-none rounded-md border border-input bg-muted px-3.5 text-base text-foreground aria-[invalid=true]:border-primary-text";
</script>

<template>
  <fieldset class="m-0 flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-3">
    <legend class="sr-only">Option {{ lettre }}</legend>
    <div class="flex items-center gap-3">
      <span
        aria-hidden="true"
        class="flex size-8 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-sm font-extrabold text-primary-text"
      >
        {{ lettre }}
      </span>
      <div role="radiogroup" :aria-label="`Type de l’option ${lettre}`" class="flex gap-1.5">
        <label
          v-for="type in ['version', 'extrait'] as const"
          :key="type"
          class="relative inline-flex min-h-11 cursor-pointer items-center rounded-[22px] border border-input px-3.5 text-sm font-bold has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
        >
          <input
            type="radio"
            :name="id('type')"
            :value="type"
            :checked="option.type === type"
            class="absolute inset-0 m-0 cursor-pointer opacity-0"
            @change="emit('changer', { type })"
          />
          {{ type === "version" ? "Version" : "Extrait" }}
        </label>
      </div>
      <button
        v-if="peutRetirer"
        type="button"
        :aria-label="`Retirer l’option ${lettre}`"
        class="ml-auto flex size-11 items-center justify-center rounded-[22px] text-foreground-2 hover:bg-muted"
        @click="emit('retirer')"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>

    <div class="grid gap-3 sm:grid-cols-2">
      <div>
        <label :for="id('son')" class="mb-1.5 block text-[13px] font-bold text-foreground-2">
          Son
        </label>
        <select
          :id="id('son')"
          :class="CHAMP_SELECT"
          :value="option.sonId"
          :aria-invalid="erreur('son') !== undefined"
          :aria-describedby="id('son-message')"
          @change="choisirSon"
        >
          <option value="" disabled>Choisir un son</option>
          <option v-for="son in sons" :key="son.id" :value="son.id">{{ son.titre }}</option>
        </select>
        <p
          v-if="erreur('son') !== undefined"
          :id="id('son-message')"
          class="mt-1.5 mb-0 text-xs text-primary-text"
        >
          {{ erreur("son") }}
        </p>
      </div>

      <div v-if="option.type === 'version'">
        <label :for="id('version')" class="mb-1.5 block text-[13px] font-bold text-foreground-2">
          Version
        </label>
        <select
          :id="id('version')"
          :class="CHAMP_SELECT"
          :value="option.versionId"
          :disabled="option.sonId === ''"
          :aria-invalid="erreur('version') !== undefined"
          :aria-describedby="id('version-message')"
          @change="choisirVersion"
        >
          <option value="" disabled>Choisir une version</option>
          <option v-for="version in pretes" :key="version.id" :value="version.id">
            {{ version.libelle }}
          </option>
        </select>
        <p :id="id('version-message')" class="mt-1.5 mb-0 text-xs text-muted-foreground">
          <span v-if="erreur('version') !== undefined" class="text-primary-text">
            {{ erreur("version") }}
          </span>
          <template v-else-if="option.sonId !== '' && pretes.length === 1">
            Ce son n’a qu’une version : choisis plutôt un extrait.
          </template>
        </p>
      </div>

      <template v-else>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label :for="id('debut')" class="mb-1.5 block text-[13px] font-bold text-foreground-2">
              Début (m:ss)
            </label>
            <Input
              :id="id('debut')"
              :model-value="option.debut"
              placeholder="0:48"
              inputmode="numeric"
              :aria-invalid="erreur('extrait') !== undefined"
              :aria-describedby="id('extrait-message')"
              @update:model-value="emit('changer', { debut: $event })"
            />
          </div>
          <div>
            <label :for="id('fin')" class="mb-1.5 block text-[13px] font-bold text-foreground-2">
              Fin (m:ss)
            </label>
            <Input
              :id="id('fin')"
              :model-value="option.fin"
              placeholder="1:10"
              inputmode="numeric"
              :aria-invalid="erreur('extrait') !== undefined"
              :aria-describedby="id('extrait-message')"
              @update:model-value="emit('changer', { fin: $event })"
            />
          </div>
        </div>
      </template>
    </div>
    <p
      v-if="option.type === 'extrait'"
      :id="id('extrait-message')"
      class="m-0 text-xs"
      :class="erreur('extrait') === undefined ? 'text-muted-foreground' : 'text-primary-text'"
    >
      {{ erreur("extrait") ?? "L’extrait se joue dans la version principale du son." }}
    </p>
  </fieldset>
</template>
