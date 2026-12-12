<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { RouterLink, useRouter } from "vue-router";

import { ProblemeApi } from "@/shared/api/probleme";
import { LIBELLES_GENRE, LIBELLES_VISIBILITE } from "@/shared/lib/libelles";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import ChoisirImage from "@/shared/ui/ChoisirImage.vue";
import Icone from "@/shared/ui/Icone.vue";
import { Input } from "@/shared/ui/input";
import Pochette from "@/shared/ui/Pochette.vue";

import {
  useDeposerPochetteProjet,
  useEnregistrerProjet,
  useProjet,
  useRemplacerSons,
  useSonsDuProjet,
} from "../api/requetes";
import { LIBELLES_TYPE } from "../format";

import BibliothequeProjet from "./BibliothequeProjet.vue";
import TracklistProjet from "./TracklistProjet.vue";

import type { CreationProjet, EntreeTracklist, TypeProjet } from "../types";

type Visibilite = keyof typeof LIBELLES_VISIBILITE;

/**
 * Écran 10 : créer ou modifier un EP ou un album, et ranger ses sons dans
 * l'ordre d'écoute. Sans `projetId`, c'est un nouveau projet.
 */
const props = defineProps<{ projetId?: string }>();
const routeur = useRouter();

const projet = useProjet(() => props.projetId ?? "");
const sonsDuProjet = useSonsDuProjet(() => props.projetId ?? "");
const enregistrer = useEnregistrerProjet();
const remplacer = useRemplacerSons();
const deposerPochette = useDeposerPochetteProjet();

/** L'image recadrée, envoyée avec le projet : un nouveau projet n'a pas encore d'identifiant. */
const pochette = ref<Blob | null>(null);
const apercu = ref<string | null>(null);
function choisirPochette(image: Blob): void {
  if (apercu.value !== null) URL.revokeObjectURL(apercu.value);
  pochette.value = image;
  apercu.value = URL.createObjectURL(image);
}
function retirerPochette(): void {
  if (apercu.value !== null) URL.revokeObjectURL(apercu.value);
  pochette.value = null;
  apercu.value = null;
}
onBeforeUnmount(retirerPochette);
const urlPochette = computed(() => apercu.value ?? projet.data.value?.pochetteUrl ?? null);

const valeurs = reactive<{
  titre: string;
  type: TypeProjet;
  sortiePrevueLe: string;
  genre: string;
  description: string;
  placesVisees: number | "";
  visibilite: Visibilite;
}>({
  titre: "",
  type: "ep",
  sortiePrevueLe: "",
  genre: "",
  description: "",
  placesVisees: "",
  visibilite: "privee",
});
const sons = ref<EntreeTracklist[]>([]);
const erreurs = ref<Record<string, string>>({});
const erreur = ref<string>();

watch(
  () => projet.data.value,
  (lu) => {
    if (lu === undefined || props.projetId === undefined) return;
    Object.assign(valeurs, {
      titre: lu.titre,
      type: lu.type,
      sortiePrevueLe: lu.sortiePrevueLe ?? "",
      genre: lu.genre ?? "",
      description: lu.description ?? "",
      placesVisees: lu.placesVisees ?? "",
      visibilite: lu.visibilite ?? "privee",
    });
  },
  { immediate: true },
);
watch(
  () => sonsDuProjet.data.value,
  (lus) => {
    if (lus === undefined || props.projetId === undefined) return;
    sons.value = lus.elements.map((son) => ({ ...son }));
  },
  { immediate: true },
);

function corps(): CreationProjet {
  return {
    titre: valeurs.titre.trim(),
    type: valeurs.type,
    sortiePrevueLe: valeurs.sortiePrevueLe === "" ? null : valeurs.sortiePrevueLe,
    genre: valeurs.genre === "" ? null : (valeurs.genre as keyof typeof LIBELLES_GENRE),
    description: valeurs.description.trim() === "" ? null : valeurs.description.trim(),
    visibilite: valeurs.visibilite,
    ...(valeurs.placesVisees === "" ? {} : { placesVisees: valeurs.placesVisees }),
  };
}

async function soumettre(): Promise<void> {
  erreurs.value = {};
  erreur.value = undefined;
  try {
    const enregistre = await enregistrer.mutateAsync({
      id: props.projetId ?? null,
      corps: corps(),
    });
    if (!enregistre.valide) await remplacer.mutateAsync({ id: enregistre.id, sons: sons.value });
    if (pochette.value !== null)
      await deposerPochette.mutateAsync({ id: enregistre.id, image: pochette.value });
    annoncer("Projet enregistré.");
    await routeur.push(`/projets/${enregistre.id}`);
  } catch (probleme) {
    if (probleme instanceof ProblemeApi) {
      erreurs.value = { ...probleme.champs };
      erreur.value = probleme.message;
    } else {
      erreur.value = "L’enregistrement a échoué. Réessaie.";
    }
  }
}

const TYPES = Object.entries(LIBELLES_TYPE) as [TypeProjet, string][];
const VISIBILITES = Object.entries(LIBELLES_VISIBILITE) as [
  keyof typeof LIBELLES_VISIBILITE,
  { libelle: string; description: string },
][];
const ICONES_VISIBILITE: Record<Visibilite, "cadenas" | "monde" | "calendrier"> = {
  privee: "cadenas",
  publique: "monde",
  programmee: "calendrier",
};
const verrouille = computed(() => projet.data.value?.valide === true);
const classeChamp = "h-12 w-full rounded-md border border-input bg-muted px-3.5 text-base";
const classePastille =
  "relative inline-flex min-h-11 cursor-pointer items-center rounded-[22px] border border-input px-4 text-sm font-bold has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-ring";
</script>

<template>
  <form class="flex flex-col gap-8 pb-24" novalidate @submit.prevent="soumettre">
    <header>
      <p class="m-0 text-xs font-bold tracking-wider text-muted-foreground uppercase">
        {{ projetId === undefined ? "Nouveau projet" : "Modifier le projet" }}
      </p>
      <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
        {{ projetId === undefined ? "Crée ton EP ou ton album." : valeurs.titre }}
      </h1>
      <p class="mt-1 mb-0 max-w-prose text-[15px] text-foreground-2">
        Ajoute tes sons déjà importés, range-les dans l’ordre d’écoute, puis partage le projet.
      </p>
    </header>

    <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div class="flex min-w-0 flex-col gap-6">
        <div
          class="grid gap-5 rounded-[22px] border border-border bg-card p-5 sm:grid-cols-2 sm:p-6"
        >
          <div class="flex flex-wrap items-center gap-4 sm:col-span-2">
            <Pochette
              :graine="projetId ?? 'nouveau-projet'"
              :url="urlPochette"
              class="size-36 rounded-[18px] shadow-[0_30px_60px_-32px_rgba(0,0,0,0.5)]"
            />
            <div class="flex flex-col gap-2">
              <span class="font-bold">Pochette du projet</span>
              <span class="text-sm text-muted-foreground">
                JPG, PNG ou WebP : tu la recadres avant l’envoi.
              </span>
              <div class="flex flex-wrap items-start gap-2">
                <ChoisirImage
                  id="projet-pochette"
                  titre-recadrage="Recadrer la pochette du projet"
                  @choisie="choisirPochette"
                />
                <button
                  v-if="pochette !== null"
                  type="button"
                  class="inline-flex min-h-11 items-center rounded-[22px] border border-input px-4 text-sm font-bold hover:bg-muted"
                  @click="retirerPochette"
                >
                  Retirer
                </button>
              </div>
            </div>
          </div>
          <ChampFormulaire
            id="projet-titre"
            etiquette="Titre du projet (obligatoire)"
            :erreur="erreurs.titre"
            class="sm:col-span-2"
          >
            <template #default="{ attributs }">
              <Input v-bind="attributs" v-model="valeurs.titre" required maxlength="100" />
            </template>
          </ChampFormulaire>

          <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
            <legend class="mb-2 text-sm font-bold">Type</legend>
            <div class="flex gap-2">
              <label v-for="[valeur, libelle] in TYPES" :key="valeur" :class="classePastille">
                <input
                  v-model="valeurs.type"
                  type="radio"
                  name="type"
                  :value="valeur"
                  class="absolute inset-0 cursor-pointer opacity-0"
                />
                {{ libelle }}
              </label>
            </div>
          </fieldset>

          <ChampFormulaire
            id="projet-sortie"
            etiquette="Sortie prévue"
            :erreur="erreurs.sortiePrevueLe"
          >
            <template #default="{ attributs }">
              <input
                v-bind="attributs"
                v-model="valeurs.sortiePrevueLe"
                type="date"
                :class="classeChamp"
              />
            </template>
          </ChampFormulaire>

          <ChampFormulaire id="projet-genre" etiquette="Genre" :erreur="erreurs.genre">
            <template #default="{ attributs }">
              <select v-bind="attributs" v-model="valeurs.genre" :class="classeChamp">
                <option value="">Choisir un genre</option>
                <option v-for="(libelle, valeur) in LIBELLES_GENRE" :key="valeur" :value="valeur">
                  {{ libelle }}
                </option>
              </select>
            </template>
          </ChampFormulaire>

          <ChampFormulaire
            id="projet-places"
            etiquette="Places dans la tracklist"
            aide="Combien de sons tu vises, de 1 à 40."
            :erreur="erreurs.placesVisees"
          >
            <template #default="{ attributs }">
              <input
                v-bind="attributs"
                v-model.number="valeurs.placesVisees"
                type="number"
                min="1"
                max="40"
                :class="classeChamp"
              />
            </template>
          </ChampFormulaire>

          <ChampFormulaire
            id="projet-description"
            etiquette="Description"
            :erreur="erreurs.description"
            class="sm:col-span-2"
          >
            <template #default="{ attributs }">
              <textarea
                v-bind="attributs"
                v-model="valeurs.description"
                maxlength="500"
                rows="3"
                class="w-full rounded-md border border-input bg-muted p-3.5 text-base"
              />
            </template>
          </ChampFormulaire>
        </div>

        <TracklistProjet v-model="sons" :verrouille="verrouille" />

        <fieldset class="m-0 flex flex-col gap-3 border-0 p-0">
          <legend class="mb-3 text-xl font-extrabold">Visibilité</legend>
          <div class="grid gap-2 sm:grid-cols-3">
            <label
              v-for="[valeur, visibilite] in VISIBILITES"
              :key="valeur"
              class="relative flex cursor-pointer flex-col gap-1.5 rounded-[18px] border border-input bg-card p-4 has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-ring"
            >
              <span class="flex items-center justify-between gap-2">
                <Icone :nom="ICONES_VISIBILITE[valeur]" :taille="20" class="text-foreground-2" />
                <input
                  v-model="valeurs.visibilite"
                  type="radio"
                  name="visibilite"
                  :value="valeur"
                  class="size-5 accent-[var(--primary)]"
                />
              </span>
              <span class="font-bold">{{ visibilite.libelle }}</span>
              <span class="text-[13px] text-muted-foreground">{{ visibilite.description }}</span>
            </label>
          </div>
          <p class="m-0 text-xs text-muted-foreground">
            Les liens de partage, eux, restent privés.
          </p>
        </fieldset>
      </div>

      <aside class="lg:sticky lg:top-20">
        <BibliothequeProjet v-model="sons" :verrouille="verrouille" />
      </aside>
    </div>

    <div
      class="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur"
    >
      <div class="mx-auto flex max-w-[1160px] flex-wrap items-center gap-3 px-5 py-3">
        <p class="m-0 mr-auto text-sm text-muted-foreground">
          <template v-if="erreur">
            <span role="alert" class="font-bold text-primary-text">{{ erreur }}</span>
          </template>
          <template v-else>
            {{
              projetId === undefined
                ? "Nouveau projet, pas encore enregistré"
                : `${String(sons.length)} son${sons.length > 1 ? "s" : ""} dans le projet`
            }}
          </template>
        </p>
        <RouterLink
          :to="projetId === undefined ? '/projets' : `/projets/${projetId}`"
          class="inline-flex min-h-12 items-center rounded-3xl border border-input px-[22px] text-[15px] font-bold text-foreground no-underline"
        >
          Annuler
        </RouterLink>
        <Button type="submit" :disabled="enregistrer.isPending.value || remplacer.isPending.value">
          Enregistrer le projet
        </Button>
      </div>
    </div>
  </form>
</template>
