<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { useEcouterDansLeStudio } from "@/shared/lecture/ecouter";
import { formaterPosition } from "@/shared/lib/temps";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useSonsDuProjet } from "../api/requetes";
import { ajoute, estNouveau, LIBELLES_TYPE, pluriel } from "../bibliotheque";
import { LIBELLES_VISIBILITE } from "../format";

import type { ProjetResume, SonResume } from "../types";

/** Écran 6 : un EP ou un album parmi les sons, ses trois premiers titres et ses chiffres. */
const props = defineProps<{
  projet: ProjetResume;
  /** Les sons de la liste, pour la durée et les commentaires de chaque titre. */
  sons: ReadonlyMap<string, SonResume>;
  maintenant: Date;
}>();

const APERCU = 3;
const titres = useSonsDuProjet(() => props.projet.id);
const lignes = computed(() => titres.data.value ?? []);
const premiers = computed(() => lignes.value.slice(0, APERCU));
const ajouteLe = computed(() => new Date(props.projet.creeLe));

const dureeTotaleMs = computed(() =>
  lignes.value.reduce((total, ligne) => total + (props.sons.get(ligne.sonId)?.dureeMs ?? 0), 0),
);
const entete = computed(() => {
  const parties = [pluriel(props.projet.sons, "son")];
  if (dureeTotaleMs.value > 0)
    parties.push(`${String(Math.round(dureeTotaleMs.value / 60_000))} min`);
  return parties.join(" · ");
});
const chiffres = computed(() => {
  const ecoutes = lignes.value.reduce((total, ligne) => total + ligne.ecoutes, 0);
  const commentaires = lignes.value.reduce(
    (total, ligne) => total + (props.sons.get(ligne.sonId)?.apercu.commentaires ?? 0),
    0,
  );
  if (ecoutes === 0) {
    return [
      "Pas encore écouté",
      commentaires === 0 ? "aucun commentaire" : pluriel(commentaires, "commentaire"),
    ];
  }
  return [
    pluriel(ecoutes, "écoute"),
    commentaires === 0 ? "aucun commentaire" : pluriel(commentaires, "commentaire"),
  ];
});

const ecouter = useEcouterDansLeStudio();
const erreur = ref<string>();
async function jouer(): Promise<void> {
  const premier = lignes.value[0];
  if (premier === undefined) return;
  erreur.value = undefined;
  try {
    await ecouter(premier.sonId, { projet: props.projet.titre });
  } catch (probleme) {
    erreur.value = probleme instanceof Error ? probleme.message : "Lecture impossible.";
  }
}

const BOUTON =
  "inline-flex min-h-11 items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold text-foreground no-underline hover:bg-muted-2";
</script>

<template>
  <article
    :aria-labelledby="`projet-${projet.id}`"
    class="flex gap-5 rounded-[20px] border border-primary/40 bg-card p-4"
  >
    <Pochette
      :graine="projet.id"
      :url="projet.pochetteUrl"
      class="hidden size-36 shrink-0 rounded-[14px] shadow-[8px_-6px_0_-2px_var(--muted-2),0_14px_30px_-14px_rgba(0,0,0,0.5)] sm:block"
    />
    <div class="flex min-w-0 flex-auto flex-col gap-2.5">
      <div class="flex items-start gap-3">
        <button
          type="button"
          class="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:brightness-105 disabled:opacity-50"
          :disabled="lignes.length === 0"
          :aria-label="`Écouter « ${projet.titre} »`"
          @click="jouer"
        >
          <Icone nom="lecture" :taille="18" />
        </button>
        <div class="min-w-0 flex-auto">
          <p class="m-0 text-[13px] leading-[18px] text-muted-foreground">
            <span class="font-bold text-primary-text">{{ LIBELLES_TYPE[projet.type] }}</span>
            · {{ entete }}
          </p>
          <h3
            :id="`projet-${projet.id}`"
            class="m-0 truncate text-[19px] leading-6 font-extrabold tracking-[-0.02em]"
          >
            {{ projet.titre }}
          </h3>
        </div>
        <div class="flex shrink-0 flex-col items-end gap-1.5">
          <p class="m-0 text-xs text-muted-foreground">{{ ajoute(ajouteLe, maintenant) }}</p>
          <p class="m-0 flex flex-wrap justify-end gap-1.5">
            <span
              v-if="estNouveau(ajouteLe, maintenant)"
              class="inline-flex h-[22px] items-center rounded-[11px] bg-success-soft px-2 text-[11px] font-extrabold text-success-text"
              >Nouveau</span
            >
            <span
              class="inline-flex h-[22px] items-center gap-1 rounded-[11px] bg-muted-2 px-2 text-[11px] font-bold text-foreground-2"
            >
              <Icone v-if="projet.visibilite === 'privee'" nom="cadenas" :taille="11" />
              {{ LIBELLES_VISIBILITE[projet.visibilite].libelle }}</span
            >
          </p>
        </div>
      </div>

      <ol
        v-if="premiers.length > 0"
        class="m-0 flex list-none flex-col p-0"
        :aria-label="`Premiers titres de « ${projet.titre} »`"
      >
        <li
          v-for="ligne in premiers"
          :key="ligne.sonId"
          class="flex min-h-11 items-center gap-3 rounded-xl px-3"
        >
          <span class="w-4 text-right text-[13px] font-bold text-muted-foreground tabular-nums">{{
            ligne.position
          }}</span>
          <Pochette :graine="ligne.sonId" :url="ligne.pochetteUrl" class="size-7 rounded-md" />
          <span class="min-w-0 flex-auto truncate text-[15px] font-bold">{{ ligne.titre }}</span>
          <span
            v-if="(sons.get(ligne.sonId)?.versions ?? 1) > 1"
            class="text-xs text-muted-foreground"
            >{{ sons.get(ligne.sonId)?.versions }} versions</span
          >
          <span class="text-[13px] text-muted-foreground tabular-nums">{{
            formaterPosition(sons.get(ligne.sonId)?.dureeMs ?? 0)
          }}</span>
        </li>
      </ol>
      <p v-else-if="titres.isSuccess.value" class="m-0 text-sm text-muted-foreground">
        Aucun son pour l'instant.
      </p>
      <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <ul
          class="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px] text-muted-foreground"
          :aria-label="`Chiffres de « ${projet.titre} »`"
        >
          <li v-for="chiffre in chiffres" :key="chiffre">{{ chiffre }}</li>
        </ul>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            :to="`/projets/${projet.id}/modifier`"
            :aria-label="`Modifier « ${projet.titre} »`"
            :class="BOUTON"
          >
            <Icone nom="modifier" :taille="16" />
            Modifier
          </RouterLink>
          <RouterLink :to="`/projets/${projet.id}`" :class="BOUTON">
            {{ projet.sons > 1 ? `Voir les ${pluriel(projet.sons, "son")}` : "Voir le projet" }}
            <Icone nom="suivant" :taille="16" />
          </RouterLink>
          <RouterLink
            :to="{ path: '/partages', query: { projet: projet.id } }"
            :aria-label="`Partager « ${projet.titre} »`"
            :class="BOUTON"
          >
            <Icone nom="lien" :taille="16" />
            Partager
          </RouterLink>
        </div>
      </div>
    </div>
  </article>
</template>
