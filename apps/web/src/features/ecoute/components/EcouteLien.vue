<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { useLien } from "../api/requetes";

import InviteQuiRevient from "./InviteQuiRevient.vue";
import LecteurEcoute from "./LecteurEcoute.vue";
import LienIndisponible from "./LienIndisponible.vue";
import ProjetPartage from "./ProjetPartage.vue";

import type { Depart, PorteeAvis, SlugIndisponible } from "../types";

/**
 * Ce qu'ouvre un lien de partage : le lecteur (écran 1), un projet (écran 5),
 * l'accueil de qui revient (écran 16) ou l'écran 13.
 */
const props = defineProps<{ jeton: string }>();
defineSlots<{ avis?: (portee: PorteeAvis) => unknown }>();
const lien = useLien(() => props.jeton);
/** Un 410 reçu en pleine écoute (lien révoqué entre-temps) remplace le lecteur. */
const coupe = ref<SlugIndisponible>();

const son = computed(() => {
  const etat = lien.data.value;
  if (etat?.etat !== "ouvert") return;
  const cible = etat.partage.cible;
  // Le type généré ne sait pas discriminer sur « type » : la présence des versions suffit.
  return "versions" in cible ? cible : undefined;
});

const projet = computed(() => {
  const etat = lien.data.value;
  if (etat?.etat !== "ouvert") return;
  const cible = etat.partage.cible;
  return "sons" in cible ? cible : undefined;
});

/** Qui revient sur un lien déjà écouté voit d'abord l'écran 16, jusqu'à ce qu'il en sorte. */
const accueilQuitte = ref(false);
const depart = ref<Depart>();

const suivi = computed(() => {
  const etat = lien.data.value;
  if (etat?.etat !== "ouvert" || accueilQuitte.value) return;
  const deja = etat.partage.suivi;
  return deja?.sons.some(({ reprise }) => reprise !== null) === true ? deja : undefined;
});

function reprendre(choisi: Depart): void {
  depart.value = choisi;
  accueilQuitte.value = true;
}

function surIndisponible(slug: string): void {
  coupe.value = slug as SlugIndisponible;
}
</script>

<template>
  <div v-if="lien.isPending.value" role="status" class="text-foreground-2">Ouverture du lien…</div>

  <section v-else-if="lien.isError.value" class="flex flex-col gap-3">
    <h1 class="m-0 text-[30px] font-extrabold">Lien indisponible</h1>
    <p role="alert" class="m-0 text-foreground-2">{{ lien.error.value?.message }}</p>
  </section>

  <LienIndisponible
    v-else-if="coupe !== undefined && lien.data.value?.etat === 'ouvert'"
    :jeton="jeton"
    :slug="coupe"
    :nom-scene="lien.data.value.partage.artiste.nomScene"
  />

  <LienIndisponible
    v-else-if="lien.data.value?.etat === 'indisponible'"
    :jeton="jeton"
    :slug="lien.data.value.slug"
    :nom-scene="lien.data.value.nomScene"
  />

  <InviteQuiRevient
    v-else-if="lien.data.value?.etat === 'ouvert' && suivi !== undefined"
    :partage="lien.data.value.partage"
    :suivi="suivi"
    :sons="son === undefined ? (projet?.sons ?? []) : [son]"
    :titre="son?.titre ?? projet?.titre ?? ''"
    :libelle-tout="son === undefined ? 'Voir tout le projet' : 'Voir le son'"
    @reprendre="reprendre"
    @tout-voir="accueilQuitte = true"
  />

  <LecteurEcoute
    v-else-if="lien.data.value?.etat === 'ouvert' && son !== undefined"
    :jeton="jeton"
    :partage="lien.data.value.partage"
    :son="son"
    :reprise="depart?.reprise ?? undefined"
    :demarrer="depart !== undefined"
    @indisponible="surIndisponible"
  >
    <template #avis="portee">
      <slot name="avis" v-bind="{ ...portee, jeton, partage: lien.data.value.partage, son }" />
    </template>
  </LecteurEcoute>

  <ProjetPartage
    v-else-if="lien.data.value?.etat === 'ouvert' && projet !== undefined"
    :jeton="jeton"
    :partage="lien.data.value.partage"
    :projet="projet"
    :depart="depart"
    @indisponible="surIndisponible"
  >
    <template #avis="portee">
      <slot name="avis" v-bind="portee" />
    </template>
  </ProjetPartage>

  <section v-else class="flex flex-col gap-4" aria-labelledby="titre-inconnu">
    <h1 id="titre-inconnu" class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
      Ce lien n’existe pas
    </h1>
    <p class="m-0 text-[15px] leading-[22px] text-foreground-2">
      Il est peut-être incomplet ou mal copié. Nous ne pouvons pas te dire à quoi il menait.
    </p>
    <ul class="m-0 flex flex-col gap-1 pl-5 text-sm text-foreground-2">
      <li>Vérifie que le lien est complet, sans espace ni caractère en trop.</li>
      <li>Demande-le à nouveau à la personne qui te l’a envoyé.</li>
    </ul>
    <p class="m-0 text-sm">
      Tu es artiste ?
      <RouterLink to="/connexion" class="font-bold text-primary-text underline">
        Te connecter
      </RouterLink>
    </p>
  </section>
</template>
