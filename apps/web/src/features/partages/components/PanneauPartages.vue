<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

import {
  useCreerPartage,
  usePartagesDuSon,
  useRevoquerPartage,
  useSondagesOuverts,
} from "../api/requetes";
import { dateExpiration, EXPIRATIONS, LIBELLES_STATUT, urlPartage } from "../format";

import CopierLien from "./CopierLien.vue";

import type { Expiration } from "../format";
import type { Partage } from "../types";

/**
 * Écran 4 pour un son : créer un lien privé, avec ou sans sondage joint
 * (jalon M4), le copier, le désactiver. Les projets se partageront au jalon M5.
 */
const props = defineProps<{ sonId: string; titre: string; pret: boolean }>();

const partages = usePartagesDuSon(() => props.sonId);
const creer = useCreerPartage();
const revoquer = useRevoquerPartage();

const expiration = ref<Expiration>("7j");
const ecoutesMax = ref(50);
const illimitees = ref(false);
const commentaires = ref(true);
const anonymat = ref(true);
const aveugle = ref(true);
const sondageId = ref("");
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
      cible: { type: "son", id: props.sonId },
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
    annoncer("Lien désactivé : il ne donne plus accès au son.");
  } catch (probleme) {
    erreur.value =
      probleme instanceof ProblemeApi ? probleme.message : "La désactivation a échoué.";
  }
}

const classeCase = "size-5 shrink-0 accent-primary";
const classePastille =
  "min-h-11 rounded-[22px] border px-4 text-sm font-bold has-[:checked]:border-primary has-[:checked]:bg-primary-soft";
</script>

<template>
  <div class="flex flex-col gap-6">
    <section aria-labelledby="titre-nouveau-partage" class="flex flex-col gap-4">
      <h2 id="titre-nouveau-partage" class="m-0 text-xl font-extrabold">Créer un lien</h2>
      <p class="m-0 text-sm text-foreground-2">
        Un lien de partage est toujours privé : seules les personnes qui l’ont reçu peuvent écouter
        « {{ titre }} ».
      </p>
      <p v-if="!pret" class="m-0 text-sm font-bold text-primary-text">
        Ce son est encore en traitement : tu pourras le partager dès qu’il sera prêt.
      </p>

      <form v-else class="flex flex-col gap-5" @submit.prevent="creerLien">
        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Date d’expiration</legend>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="choix in EXPIRATIONS"
              :key="choix.valeur"
              :class="classePastille"
              class="inline-flex cursor-pointer items-center gap-2 border-input"
            >
              <input
                v-model="expiration"
                type="radio"
                name="expiration"
                :value="choix.valeur"
                :class="classeCase"
              />
              {{ choix.libelle }}
            </label>
          </div>
        </fieldset>

        <fieldset class="m-0 flex flex-col gap-2 border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Nombre d’écoutes maximum</legend>
          <div class="flex flex-wrap items-center gap-4">
            <label class="flex items-center gap-2 text-sm">
              <span>Écoutes</span>
              <input
                v-model.number="ecoutesMax"
                type="number"
                min="1"
                max="10000"
                :disabled="illimitees"
                class="min-h-11 w-28 rounded-[14px] border border-input bg-muted px-3 tabular-nums"
              />
            </label>
            <label class="flex items-center gap-2 text-sm">
              <input v-model="illimitees" type="checkbox" :class="classeCase" />
              Écoutes illimitées
            </label>
          </div>
        </fieldset>

        <fieldset class="m-0 flex flex-col gap-3 border-0 p-0">
          <legend class="mb-2 text-sm font-bold">Interactions</legend>
          <label class="flex items-start gap-3 text-sm">
            <input v-model="commentaires" type="checkbox" :class="classeCase" />
            <span>
              <strong>Commentaires autorisés</strong><br />
              <span class="text-muted-foreground">Horodatés, à un instant précis.</span>
            </span>
          </label>
          <label class="flex items-start gap-3 text-sm">
            <input v-model="anonymat" type="checkbox" :class="classeCase" />
            <span>
              <strong>Autoriser l’anonymat</strong><br />
              <span class="text-muted-foreground">
                Tes proches choisissent d’apparaître sous leur prénom ou en anonyme.
              </span>
            </span>
          </label>
          <label class="flex items-start gap-3 text-sm">
            <input v-model="aveugle" type="checkbox" :class="classeCase" />
            <span>
              <strong>Avis à l’aveugle</strong><br />
              <span class="text-muted-foreground">
                Chacun voit les avis des autres après avoir donné le sien.
              </span>
            </span>
          </label>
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
      <h2 id="titre-liens-existants" class="m-0 text-xl font-extrabold">Liens de ce son</h2>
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
