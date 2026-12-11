<script setup lang="ts">
import { usePreferences } from "@/shared/api/preferences";
import { ProblemeApi } from "@/shared/api/probleme";
import { LIBELLES_GENRE, LIBELLES_VISIBILITE } from "@/shared/lib/libelles";
import { annoncer } from "@/shared/ui/annonce";
import Interrupteur from "@/shared/ui/Interrupteur.vue";

import { useRemplacerPreferences } from "../api/requetes";
import { depuisOption, ECOUTES_PAR_DEFAUT, EXPIRATIONS_PAR_DEFAUT, versOption } from "../options";

import type { Preferences } from "../types";
import type { components } from "@avant-premiere/contract";

type Genre = components["schemas"]["Genre"];
type NouveauxSons = Preferences["nouveauxSons"];
type Partages = Preferences["partages"];

/**
 * Écran 12, sections « Pour tes nouveaux sons » et « Liens de partage » :
 * chaque changement est enregistré tout de suite (PUT de l'objet entier).
 */
const preferences = usePreferences();
const remplacer = useRemplacerPreferences();

const VISIBILITES = (["privee", "publique"] as const).map((valeur) => ({
  valeur,
  ...LIBELLES_VISIBILITE[valeur],
}));
const GENRES = Object.entries(LIBELLES_GENRE) as [Genre, string][];

async function enregistrer(
  modif: {
    nouveauxSons?: Partial<NouveauxSons>;
    partages?: Partial<Partages>;
  },
  message: string,
): Promise<void> {
  const actuelles = preferences.data.value;
  if (actuelles === undefined) return;
  try {
    await remplacer.mutateAsync({
      nouveauxSons: { ...actuelles.nouveauxSons, ...modif.nouveauxSons },
      partages: { ...actuelles.partages, ...modif.partages },
    });
    annoncer(message);
  } catch (probleme) {
    annoncer(probleme instanceof ProblemeApi ? probleme.message : "L’enregistrement a échoué.");
  }
}

function sons<K extends keyof NouveauxSons>(cle: K, valeur: NouveauxSons[K], message: string) {
  return enregistrer({ nouveauxSons: { [cle]: valeur } }, message);
}

function liens<K extends keyof Partages>(cle: K, valeur: Partages[K], message: string) {
  return enregistrer({ partages: { [cle]: valeur } }, message);
}

function etat(actif: boolean): string {
  return actif ? "activé" : "désactivé";
}

function choisirGenre(evenement: Event): void {
  const valeur = (evenement.target as HTMLSelectElement).value;
  void sons("genre", valeur === "" ? null : (valeur as Genre), "Genre par défaut enregistré.");
}

function choisirExpiration(evenement: Event): void {
  const jours = depuisOption((evenement.target as HTMLSelectElement).value);
  void liens("expirationJours", jours, "Expiration des nouveaux liens enregistrée.");
}

function choisirEcoutes(evenement: Event): void {
  const ecoutes = depuisOption((evenement.target as HTMLSelectElement).value);
  void liens("ecoutesMax", ecoutes, "Limite d’écoutes enregistrée.");
}

const classeCarte = "flex flex-col gap-5 rounded-[22px] border border-border bg-card p-5 sm:p-6";
const classeChamp =
  "h-12 w-full rounded-md border border-input bg-muted px-3.5 text-base text-foreground sm:w-60";
const classeLigne =
  "flex flex-col gap-3 border-t border-border py-4 first-of-type:border-0 sm:flex-row sm:items-center sm:justify-between";
const classePastille =
  "relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[22px] border border-input px-4 text-sm font-bold has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2 has-focus-visible:outline-ring";
</script>

<template>
  <p v-if="preferences.isPending.value" class="m-0 text-muted-foreground">Chargement…</p>
  <p v-else-if="preferences.isError.value" role="alert" class="m-0 font-bold text-primary-text">
    Impossible de charger tes préférences.
  </p>
  <template v-else-if="preferences.data.value">
    <section id="sons" aria-labelledby="titre-sons" :class="classeCarte">
      <div>
        <h2 id="titre-sons" class="m-0 text-xl font-extrabold">Pour tes nouveaux sons</h2>
        <p class="m-0 mt-1 text-sm text-muted-foreground">
          Appliqué à chaque import. Tu peux toujours changer son par son.
        </p>
      </div>
      <fieldset :class="['m-0 min-w-0 border-0 p-0', classeLigne]">
        <legend class="float-left text-sm font-bold">
          Visibilité par défaut
          <span class="block text-xs font-normal text-muted-foreground"
            >Ce que tu choisis ici est présélectionné à l’import.</span
          >
        </legend>
        <div class="flex flex-wrap gap-2">
          <label v-for="option in VISIBILITES" :key="option.valeur" :class="classePastille">
            <input
              type="radio"
              name="visibilite-defaut"
              class="absolute inset-0 cursor-pointer opacity-0"
              :value="option.valeur"
              :checked="preferences.data.value.nouveauxSons.visibilite === option.valeur"
              @change="
                sons('visibilite', option.valeur, `Visibilité par défaut : ${option.libelle}.`)
              "
            />
            {{ option.libelle }}
          </label>
        </div>
      </fieldset>
      <div :class="classeLigne">
        <div>
          <label for="genre-defaut" class="block text-sm font-bold">Genre par défaut</label>
          <p id="genre-defaut-aide" class="m-0 text-xs text-muted-foreground">
            Prérempli dans le formulaire d’import.
          </p>
        </div>
        <select
          id="genre-defaut"
          :class="classeChamp"
          aria-describedby="genre-defaut-aide"
          :value="preferences.data.value.nouveauxSons.genre ?? ''"
          @change="choisirGenre"
        >
          <option value="">Aucun</option>
          <option v-for="[valeur, libelle] in GENRES" :key="valeur" :value="valeur">
            {{ libelle }}
          </option>
        </select>
      </div>
      <div class="divide-y divide-border rounded-2xl border border-border">
        <Interrupteur
          id="pref-commentaires"
          :model-value="preferences.data.value.nouveauxSons.commentairesAutorises"
          libelle="Commentaires horodatés"
          detail="Tes proches commentent un instant précis du son."
          @update:model-value="(v) => sons('commentairesAutorises', v, `Commentaires ${etat(v)}s.`)"
        />
        <Interrupteur
          id="pref-votes"
          :model-value="preferences.data.value.nouveauxSons.votesAutorises"
          libelle="Votes et sondages"
          detail="Ils votent entre tes versions et tes extraits."
          @update:model-value="(v) => sons('votesAutorises', v, `Votes ${etat(v)}s.`)"
        />
        <Interrupteur
          id="pref-telechargement"
          :model-value="preferences.data.value.nouveauxSons.telechargementAutorise"
          libelle="Téléchargement"
          :detail="
            preferences.data.value.nouveauxSons.telechargementAutorise
              ? 'Activé : une fois téléchargés, tes sons peuvent fuiter.'
              : 'Désactivé par défaut : tes sons peuvent fuiter s’ils sont téléchargés.'
          "
          @update:model-value="
            (v) => sons('telechargementAutorise', v, `Téléchargement ${etat(v)}.`)
          "
        />
        <Interrupteur
          id="pref-studio"
          :model-value="preferences.data.value.nouveauxSons.qualiteStudio"
          libelle="Garder l’original en qualité studio"
          detail="WAV et FLAC conservés tels quels. Tes proches écoutent une version allégée."
          @update:model-value="(v) => sons('qualiteStudio', v, `Qualité studio ${etat(v)}e.`)"
        />
      </div>
    </section>

    <section id="liens" aria-labelledby="titre-liens" :class="classeCarte">
      <div>
        <h2 id="titre-liens" class="m-0 text-xl font-extrabold">Liens de partage</h2>
        <p class="m-0 mt-1 text-sm text-muted-foreground">
          Les réglages par défaut de chaque nouveau lien. Tu peux les ajuster en créant le lien.
        </p>
      </div>
      <div>
        <div :class="classeLigne">
          <div>
            <label for="expiration-defaut" class="block text-sm font-bold">
              Expiration des liens
            </label>
            <p class="m-0 text-xs text-muted-foreground">
              Après cette durée, le lien ne s’ouvre plus.
            </p>
          </div>
          <select
            id="expiration-defaut"
            :class="classeChamp"
            :value="versOption(preferences.data.value.partages.expirationJours)"
            @change="choisirExpiration"
          >
            <option
              v-for="option in EXPIRATIONS_PAR_DEFAUT"
              :key="option.libelle"
              :value="versOption(option.jours)"
            >
              {{ option.libelle }}
            </option>
          </select>
        </div>
        <div :class="classeLigne">
          <div>
            <label for="ecoutes-defaut" class="block text-sm font-bold">Écoutes par lien</label>
            <p class="m-0 text-xs text-muted-foreground">
              Au-delà de ce nombre d’écoutes, le lien ne s’ouvre plus.
            </p>
          </div>
          <select
            id="ecoutes-defaut"
            :class="classeChamp"
            :value="versOption(preferences.data.value.partages.ecoutesMax)"
            @change="choisirEcoutes"
          >
            <option
              v-for="option in ECOUTES_PAR_DEFAUT"
              :key="option.libelle"
              :value="versOption(option.ecoutes)"
            >
              {{ option.libelle }}
            </option>
          </select>
        </div>
      </div>
      <div class="divide-y divide-border rounded-2xl border border-border">
        <Interrupteur
          id="pref-anonymat"
          :model-value="preferences.data.value.partages.anonymatAutorise"
          libelle="Autoriser l’anonymat"
          detail="Tes proches choisissent d’apparaître sous leur prénom ou en anonyme."
          @update:model-value="(v) => liens('anonymatAutorise', v, `Anonymat ${etat(v)}.`)"
        />
        <Interrupteur
          id="pref-aveugle"
          :model-value="preferences.data.value.partages.aveugle"
          libelle="Avis à l’aveugle"
          detail="Chacun ne voit les commentaires et les votes des autres qu’après avoir donné son avis."
          @update:model-value="(v) => liens('aveugle', v, `Avis à l’aveugle ${etat(v)}s.`)"
        />
      </div>
    </section>
  </template>
</template>
