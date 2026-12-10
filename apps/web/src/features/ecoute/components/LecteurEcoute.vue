<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { formaterPosition, positionParlee } from "@/shared/lib/temps";
import { Button } from "@/shared/ui/button";

import { useLecteur } from "../lecteur";

import type { CibleSon, PartageOuvert, PorteeLecteur } from "../types";

/**
 * Écran 1, partie lecteur : écouter, changer de version au même moment du
 * son. Les avis (jalon M4) viennent d'une autre fonctionnalité, par le slot
 * « avis », qui reçoit le moment écouté et de quoi y ramener le lecteur.
 */
const props = defineProps<{ jeton: string; partage: PartageOuvert; son: CibleSon }>();
const emit = defineEmits<{ indisponible: [slug: string] }>();
defineSlots<{ avis?: (portee: PorteeLecteur) => unknown }>();

const audio = ref<HTMLAudioElement | null>(null);
const lecteur = useLecteur({ jeton: props.jeton, son: props.son, audio });
const { versionId, positionMs, enLecture, chargement, erreur, indisponible } = lecteur.etat;

watch(indisponible, (slug) => {
  if (slug !== undefined) emit("indisponible", slug);
});

const expiration = computed(() =>
  props.partage.expireLe === null
    ? "sans date d’expiration"
    : `expire le ${new Date(props.partage.expireLe).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
      })}`,
);

function chercher(evenement: Event): void {
  lecteur.chercher(Number((evenement.target as HTMLInputElement).value));
}

function choisirVersion(evenement: Event): void {
  void lecteur.changerVersion((evenement.target as HTMLInputElement).value);
}

const portee = computed<PorteeLecteur>(() => ({
  positionMs: positionMs.value,
  versionId: versionId.value,
  chercher: (ms) => {
    lecteur.chercher(ms);
  },
  changerVersion: (id) => {
    void lecteur.changerVersion(id);
  },
}));
</script>

<template>
  <article class="flex flex-col gap-6" aria-labelledby="titre-ecoute">
    <header class="flex flex-col gap-1">
      <p class="m-0 text-[13px] font-bold text-primary-text">Inédit · privé</p>
      <h1 id="titre-ecoute" class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
        {{ son.titre }}
      </h1>
      <p class="m-0 text-[15px] text-foreground-2">{{ partage.artiste.nomScene }}</p>
    </header>

    <fieldset v-if="son.versions.length > 1" class="m-0 flex flex-col gap-2 border-0 p-0">
      <legend class="mb-2 text-sm font-bold">Version</legend>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="version in son.versions"
          :key="version.id"
          class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[22px] border border-input px-4 text-sm font-bold has-[:checked]:border-primary has-[:checked]:bg-primary-soft"
        >
          <input
            type="radio"
            name="version"
            :value="version.id"
            :checked="version.id === versionId"
            class="size-5 accent-primary"
            @change="choisirVersion"
          />
          {{ version.libelle }}
        </label>
      </div>
      <p class="m-0 text-[13px] text-muted-foreground">
        Change de version en pleine écoute : tu restes au même moment du son.
      </p>
    </fieldset>

    <section aria-label="Lecteur" class="flex flex-col gap-3 rounded-[20px] bg-card p-4">
      <div class="flex items-center gap-4">
        <Button
          type="button"
          :disabled="chargement"
          :aria-pressed="enLecture"
          @click="lecteur.basculer()"
        >
          {{ enLecture ? "Pause" : "Écouter" }}
        </Button>
        <p class="m-0 text-sm tabular-nums text-foreground-2" aria-hidden="true">
          {{ formaterPosition(positionMs) }} / {{ formaterPosition(son.dureeMs) }}
        </p>
      </div>
      <input
        type="range"
        min="0"
        :max="son.dureeMs"
        step="1000"
        :value="positionMs"
        aria-label="Position dans le son"
        :aria-valuetext="`${positionParlee(positionMs)} sur ${positionParlee(son.dureeMs)}`"
        class="w-full accent-primary"
        @change="chercher"
      />
      <p v-if="chargement" role="status" class="m-0 text-sm text-muted-foreground">
        Chargement du son…
      </p>
      <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
      <!-- Pas de contrôles natifs : le lecteur ci-dessus les remplace, au clavier aussi.
           Un son inédit n'a pas de paroles synchronisées à sous-titrer (M6 : paroles du son). -->
      <!-- eslint-disable-next-line vuejs-accessibility/media-has-caption -->
      <audio ref="audio" preload="none" />
    </section>

    <slot name="avis" v-bind="portee" />

    <p class="m-0 text-[13px] text-muted-foreground">
      Lien de partage de {{ partage.artiste.nomScene }} · {{ expiration }} · sans compte
    </p>
  </article>
</template>
