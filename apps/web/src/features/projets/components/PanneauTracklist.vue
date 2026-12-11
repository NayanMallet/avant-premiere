<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useRemplacerSons, useVerrou } from "../api/requetes";
import { pourcentage } from "../format";
import { avecDecision, dureeTotale, monter, suggestion } from "../tracklist";

import type { Projet, SonDuProjet } from "../types";

/**
 * Écran 2 : la tracklist (les sons retenus, dans l'ordre), à réordonner avec
 * les flèches, puis à valider pour la verrouiller (R8).
 */
const props = defineProps<{
  projet: Projet;
  sons: readonly SonDuProjet[];
  /** Durée de chaque son (liste des sons de l'artiste). */
  durees: ReadonlyMap<string, number | null>;
}>();

const verrou = useVerrou();
const remplacer = useRemplacerSons();
const erreur = ref<string>();

const retenus = computed(() => {
  const parId = new Map(props.sons.map((son) => [son.sonId, son]));
  return (props.projet.tracklist ?? []).flatMap((sonId) => {
    const son = parId.get(sonId);
    return son === undefined ? [] : [son];
  });
});
const places = computed(() => props.projet.placesVisees ?? null);
const libres = computed(() =>
  places.value === null || props.projet.valide
    ? 0
    : Math.max(0, places.value - retenus.value.length),
);
const conseil = computed(() => (libres.value > 0 ? suggestion(props.sons) : null));
const entete = computed(() => {
  const compte =
    places.value === null
      ? String(retenus.value.length)
      : `${String(retenus.value.length)}/${String(places.value)}`;
  return `${compte} · ${dureeTotale(retenus.value.map((son) => props.durees.get(son.sonId)))}`;
});
const fige = computed(() => props.projet.valide || remplacer.isPending.value);

async function enregistrer(liste: readonly SonDuProjet[], annonce: string): Promise<void> {
  erreur.value = undefined;
  try {
    await remplacer.mutateAsync({ id: props.projet.id, sons: liste });
    annoncer(annonce);
  } catch (probleme) {
    erreur.value =
      probleme instanceof ProblemeApi ? probleme.message : "La tracklist n’a pas été enregistrée.";
  }
}

async function remonter(son: SonDuProjet, rang: number): Promise<void> {
  await enregistrer(
    monter(props.sons, son.sonId),
    `« ${son.titre} » passe en ${String(rang - 1)}.`,
  );
}

async function retirer(son: SonDuProjet): Promise<void> {
  await enregistrer(
    avecDecision(props.sons, son.sonId, "candidat"),
    `« ${son.titre} » retiré de la tracklist, de nouveau candidat.`,
  );
}

async function basculer(valider: boolean): Promise<void> {
  erreur.value = undefined;
  try {
    await verrou.mutateAsync({ id: props.projet.id, valider });
    annoncer(valider ? "Tracklist validée : elle est verrouillée." : "Tracklist déverrouillée.");
  } catch (probleme) {
    erreur.value = probleme instanceof ProblemeApi ? probleme.message : "L’action a échoué.";
  }
}

const ICONE =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-2 hover:bg-muted-2 hover:text-foreground disabled:opacity-35";
</script>

<template>
  <section
    aria-labelledby="titre-tracklist"
    class="flex flex-col gap-3 self-start rounded-[22px] border border-border bg-card p-5"
  >
    <div class="flex items-baseline justify-between gap-2">
      <h2 id="titre-tracklist" class="m-0 flex items-center gap-2 text-xl font-extrabold">
        Tracklist
        <span v-if="projet.valide" class="inline-flex items-center gap-1 text-sm text-primary-text">
          <Icone nom="cadenas" :taille="16" /> (verrouillée)
        </span>
      </h2>
      <p class="m-0 text-[13px] font-bold text-muted-foreground tabular-nums">
        <span class="sr-only">Retenus et durée :</span>{{ entete }}
      </p>
    </div>
    <p class="m-0 text-sm text-foreground-2">
      {{
        projet.valide
          ? "Tracklist validée : ordre et décisions sont figés."
          : "Range les sons retenus dans l’ordre avec les flèches."
      }}
    </p>

    <ol class="m-0 flex list-none flex-col gap-2 p-0" aria-label="Ordre de la tracklist">
      <li
        v-for="(son, index) in retenus"
        :key="son.sonId"
        class="flex items-center gap-2.5 rounded-2xl border border-input bg-muted px-3 py-1.5"
      >
        <span class="w-4 text-[13px] font-bold text-muted-foreground tabular-nums">{{
          index + 1
        }}</span>
        <Pochette :graine="son.sonId" :url="son.pochetteUrl" class="size-8 shrink-0 rounded-md" />
        <span class="min-w-0 flex-auto">
          <span class="line-clamp-2 block text-sm leading-[18px] font-extrabold">{{
            son.titre
          }}</span>
          <span class="block text-xs text-muted-foreground tabular-nums">{{
            formaterPosition(durees.get(son.sonId) ?? 0)
          }}</span>
        </span>
        <template v-if="!projet.valide">
          <button
            type="button"
            :class="ICONE"
            :disabled="index === 0 || fige"
            :aria-label="`Remonter « ${son.titre} »`"
            @click="remonter(son, index + 1)"
          >
            <Icone nom="haut" :taille="16" />
          </button>
          <button
            type="button"
            :class="ICONE"
            :disabled="fige"
            :aria-label="`Retirer « ${son.titre} » de la tracklist`"
            @click="retirer(son)"
          >
            <Icone nom="fermer" :taille="16" />
          </button>
        </template>
      </li>
      <li
        v-for="place in libres"
        :key="`libre-${place}`"
        class="flex items-center gap-2.5 rounded-2xl border border-dashed border-input px-3 py-3 text-[13px] text-muted-foreground"
      >
        <span class="w-4 font-bold tabular-nums">{{ retenus.length + place }}</span>
        Place libre : choisis « Retenu » pour un son du classement.
      </li>
    </ol>

    <p
      v-if="conseil"
      class="m-0 rounded-2xl border border-chaleur-1/40 bg-chaleur-1/10 p-3 text-[13px]"
    >
      <strong>Suggestion</strong> · {{ conseil.titre }} : meilleur taux d’écoute complète des
      candidats ({{ pourcentage(conseil.tauxEcouteComplete) }}).
    </p>

    <Button
      v-if="projet.valide"
      variante="secondaire"
      type="button"
      :disabled="verrou.isPending.value"
      @click="basculer(false)"
    >
      Déverrouiller
    </Button>
    <template v-else>
      <p
        v-if="libres > 0"
        class="m-0 rounded-[22px] border border-dashed border-input p-3 text-center text-sm font-bold text-foreground-2"
      >
        Encore {{ libres }} {{ libres > 1 ? "places" : "place" }} à pourvoir
      </p>
      <Button
        :variante="libres > 0 ? 'secondaire' : 'principal'"
        type="button"
        :disabled="retenus.length === 0 || verrou.isPending.value"
        @click="basculer(true)"
      >
        Valider la tracklist
      </Button>
    </template>
    <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
  </section>
</template>
