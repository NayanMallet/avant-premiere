<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { usePreferences } from "@/shared/api/preferences";
import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";
import Interrupteur from "@/shared/ui/Interrupteur.vue";

import {
  useCreerPartage,
  usePartagesDe,
  useRevoquerPartage,
  useSondagesOuverts,
} from "../api/requetes";
import {
  dateExpiration,
  EXPIRATIONS,
  expirationDepuisJours,
  LIBELLES_STATUT,
  urlPartage,
} from "../format";

import CopierLien from "./CopierLien.vue";

import type { Expiration } from "../format";
import type { CibleLien, Partage } from "../types";

/**
 * Écran 4 pour un son ou un projet entier : créer un lien privé, avec ou sans
 * sondage joint (jalon M4), le copier, le désactiver.
 */
const props = defineProps<{ cible: CibleLien; titre: string; pret: boolean }>();

const partages = usePartagesDe(() => props.cible);
const nature = computed(() => (props.cible.type === "son" ? "son" : "projet"));
const creer = useCreerPartage();
const revoquer = useRevoquerPartage();

const expiration = ref<Expiration>("7j");
const ecoutesMax = ref(50);
const illimitees = ref(false);
const commentaires = ref(true);
const anonymat = ref(true);
const aveugle = ref(true);
const sondageId = ref("");

// Les réglages de départ viennent des préférences de l'artiste (écran 12, écart M3d).
const preferences = usePreferences();
watch(
  () => preferences.data.value?.partages,
  (defauts) => {
    if (defauts === undefined) return;
    expiration.value = expirationDepuisJours(defauts.expirationJours);
    illimitees.value = defauts.ecoutesMax === null;
    if (defauts.ecoutesMax !== null) ecoutesMax.value = defauts.ecoutesMax;
    anonymat.value = defauts.anonymatAutorise;
    aveugle.value = defauts.aveugle;
  },
  { immediate: true },
);
const sondages = useSondagesOuverts();
const cree = ref<Partage>();
const erreur = ref<string>();

const resume = computed(() => {
  const duree = EXPIRATIONS.find((choix) => choix.valeur === expiration.value)?.libelle ?? "";
  const ecoutes = illimitees.value ? "écoutes illimitées" : `${String(ecoutesMax.value)} écoutes`;
  return `Lien privé · expire : ${duree.toLowerCase()} · ${ecoutes}`;
});

async function creerLien(): Promise<void> {
  erreur.value = undefined;
  try {
    cree.value = await creer.mutateAsync({
      cible: { type: props.cible.type, id: props.cible.id },
      expireLe: dateExpiration(expiration.value),
      ecoutesMax: illimitees.value ? null : ecoutesMax.value,
      commentairesAutorises: commentaires.value,
      anonymatAutorise: anonymat.value,
      aveugle: aveugle.value,
      ...(sondageId.value === "" ? {} : { sondageId: sondageId.value }),
    });
    annoncer("Lien de partage créé.");
  } catch (probleme) {
    erreur.value =
      probleme instanceof ProblemeApi ? probleme.message : "La création a échoué. Réessaie.";
  }
}

async function desactiver(jeton: string): Promise<void> {
  try {
    await revoquer.mutateAsync(jeton);
    annoncer(`Lien désactivé : il ne donne plus accès au ${nature.value}.`);
  } catch (probleme) {
    erreur.value =
      probleme instanceof ProblemeApi ? probleme.message : "La désactivation a échoué.";
  }
}

const classePastille =
  "min-h-11 rounded-[22px] border px-4 text-sm font-bold has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-ring";
const classePas =
  "grid size-11 place-items-center rounded-full text-foreground hover:bg-muted disabled:opacity-40";
</script>

<template>
  <div class="flex flex-col gap-6">
    <section aria-labelledby="titre-nouveau-partage" class="flex flex-col gap-4">
      <h2 id="titre-nouveau-partage" class="m-0 text-xl font-extrabold">Créer un lien</h2>
      <p v-if="!pret" class="m-0 text-sm font-bold text-primary-text">
        {{
          cible.type === "son"
            ? "Ce son est encore en traitement : tu pourras le partager dès qu’il sera prêt."
            : "Aucun son de ce projet n’est prêt à écouter : ajoute ou retiens-en un d’abord."
        }}
      </p>

      <form
        v-else
        class="flex flex-col gap-6 rounded-[22px] border border-border bg-card p-5 sm:p-6"
        @submit.prevent="creerLien"
      >
        <p class="m-0 flex items-start gap-3 rounded-2xl bg-primary-soft p-4 text-sm">
          <Icone nom="cadenas" class="mt-0.5 shrink-0 text-primary-text" />
          <span>
            Un lien de partage est toujours privé : seules les personnes qui l’ont reçu peuvent
            écouter « {{ titre }} ».
          </span>
        </p>

        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Date d’expiration</legend>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="choix in EXPIRATIONS"
              :key="choix.valeur"
              :class="classePastille"
              class="relative inline-flex cursor-pointer items-center border-input"
            >
              <input
                v-model="expiration"
                type="radio"
                name="expiration"
                :value="choix.valeur"
                class="absolute inset-0 cursor-pointer opacity-0"
              />
              {{ choix.libelle }}
            </label>
          </div>
        </fieldset>

        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Nombre d’écoutes maximum</legend>
          <div class="flex flex-wrap items-center gap-4">
            <div class="inline-flex items-center gap-1 rounded-[22px] border border-input p-1">
              <button
                type="button"
                aria-label="Retirer 5 écoutes"
                :disabled="illimitees || ecoutesMax <= 5"
                :class="classePas"
                @click="ecoutesMax = Math.max(1, ecoutesMax - 5)"
              >
                <Icone nom="moins" />
              </button>
              <label class="flex items-center">
                <span class="sr-only">Écoutes</span>
                <input
                  v-model.number="ecoutesMax"
                  type="number"
                  min="1"
                  max="10000"
                  :disabled="illimitees"
                  class="h-11 w-20 border-0 bg-transparent text-center text-lg font-extrabold tabular-nums"
                />
              </label>
              <button
                type="button"
                aria-label="Ajouter 5 écoutes"
                :disabled="illimitees"
                :class="classePas"
                @click="ecoutesMax = Math.min(10000, ecoutesMax + 5)"
              >
                <Icone nom="plus" />
              </button>
            </div>
            <label class="flex items-center gap-2 text-sm">
              <input v-model="illimitees" type="checkbox" class="size-5 shrink-0 accent-primary" />
              Écoutes illimitées
            </label>
          </div>
        </fieldset>

        <fieldset class="m-0 flex flex-col border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Interactions</legend>
          <div class="divide-y divide-border rounded-2xl border border-border">
            <Interrupteur
              id="partage-commentaires"
              v-model="commentaires"
              libelle="Commentaires autorisés"
              detail="Horodatés, à un instant précis."
            />
            <Interrupteur
              id="partage-anonymat"
              v-model="anonymat"
              libelle="Autoriser l’anonymat"
              detail="Tes proches choisissent d’apparaître sous leur prénom ou en anonyme."
            />
            <Interrupteur
              id="partage-aveugle"
              v-model="aveugle"
              libelle="Avis à l’aveugle"
              detail="Chacun voit les avis des autres après avoir donné le sien."
            />
          </div>
        </fieldset>

        <div>
          <label for="sondage-partage" class="mb-1.5 block text-sm font-bold">Sondage joint</label>
          <select
            id="sondage-partage"
            v-model="sondageId"
            aria-describedby="sondage-partage-aide"
            class="h-12 w-full rounded-md border border-input bg-muted px-3.5 text-base text-foreground"
          >
            <option value="">Aucun sondage</option>
            <option
              v-for="sondage in sondages.data.value?.elements ?? []"
              :key="sondage.id"
              :value="sondage.id"
            >
              {{ sondage.question }}
            </option>
          </select>
          <p id="sondage-partage-aide" class="mt-1.5 mb-0 text-xs text-muted-foreground">
            Tes proches voteront depuis la page d’écoute. Crée un sondage dans « Sondages ».
          </p>
        </div>

        <p class="m-0 text-sm text-muted-foreground">{{ resume }}</p>
        <div>
          <Button type="submit" :disabled="creer.isPending.value">Créer le lien</Button>
        </div>
      </form>

      <div v-if="cree" class="flex flex-col gap-2 rounded-2xl border border-border p-4">
        <p class="m-0 text-sm font-bold">Ton lien est prêt</p>
        <CopierLien :url="cree.url" etiquette="Lien de partage créé" />
      </div>
      <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
    </section>

    <section aria-labelledby="titre-liens-existants" class="flex flex-col gap-3">
      <h2 id="titre-liens-existants" class="m-0 text-xl font-extrabold">
        Liens de ce {{ nature }}
      </h2>
      <p v-if="partages.isPending.value" class="m-0 text-sm text-muted-foreground">Chargement…</p>
      <p v-else-if="(partages.data.value?.elements.length ?? 0) === 0" class="m-0 text-sm">
        Aucun lien pour l’instant.
      </p>
      <ul v-else class="m-0 flex list-none flex-col gap-3 p-0">
        <li
          v-for="(partage, index) in partages.data.value?.elements"
          :key="partage.jeton"
          class="flex flex-col gap-2 rounded-2xl border border-border p-4"
        >
          <p class="m-0 flex flex-wrap items-center gap-2 text-sm">
            <strong>{{ LIBELLES_STATUT[partage.statut] }}</strong>
            <span class="tabular-nums text-muted-foreground">
              · {{ partage.ecoutesUtilisees }}
              {{ partage.ecoutesUtilisees > 1 ? "écoutes" : "écoute" }}
            </span>
          </p>
          <CopierLien
            :url="urlPartage(partage.jeton)"
            :etiquette="`Lien de partage ${String(index + 1)}`"
          />
          <div class="flex flex-wrap gap-2">
            <a
              :href="`/p/${partage.jeton}`"
              target="_blank"
              rel="noopener"
              class="text-sm font-bold text-primary-text underline underline-offset-[3px]"
            >
              Ouvrir comme un proche<span class="sr-only"> (nouvel onglet)</span>
            </a>
            <Button
              v-if="partage.statut === 'actif'"
              variante="lien"
              type="button"
              :aria-label="`Désactiver le lien de partage ${String(index + 1)}`"
              @click="desactiver(partage.jeton)"
            >
              Désactiver
            </Button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
