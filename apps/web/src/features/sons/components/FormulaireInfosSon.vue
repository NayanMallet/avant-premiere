<script setup lang="ts">
import { computed } from "vue";

import { useFormulaire } from "@/shared/lib/formulaire";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import { Input } from "@/shared/ui/input";
import Interrupteur from "@/shared/ui/Interrupteur.vue";

import { useModifierSon } from "../api/requetes";
import { LIBELLES_GENRE, LIBELLES_VISIBILITE } from "../format";
import { schemaInfosSon, valeursDepuisSon, versModification } from "../schemas";

import type { Genre, Son, Visibilite } from "../types";

/**
 * Écrans 8 et 9 : les infos d'un son (titre, visibilité, ce que les proches
 * peuvent faire, détails avancés). Le même formulaire sert à l'import et à la
 * modification ; il envoie PATCH /sons/{id}.
 */
const props = defineProps<{ son: Son; libelleEnvoi?: string }>();
const emit = defineEmits<{ enregistre: [son: Son] }>();

const prefixe = computed(() => `infos-${props.son.id}`);
const formulaire = useFormulaire(schemaInfosSon, valeursDepuisSon(props.son));
const { valeurs, erreurs, erreurGenerale } = formulaire;
const modifier = useModifierSon();

const VISIBILITES = Object.entries(LIBELLES_VISIBILITE) as [
  Visibilite,
  { libelle: string; description: string },
][];
const GENRES = Object.entries(LIBELLES_GENRE) as [Genre, string][];

const CHAMPS_DETAILS = new Set([
  "artistes",
  "genre",
  "tags",
  "description",
  "tempo",
  "tonalite",
  "credits",
  "paroles",
]);
const detailsOuverts = computed(() =>
  Object.keys(erreurs.value).some((champ) => CHAMPS_DETAILS.has(champ)),
);

function focaliserPremiereErreur(): void {
  const champ = Object.keys(erreurs.value)[0];
  if (champ !== undefined) document.getElementById(`${prefixe.value}-${champ}`)?.focus();
}

async function envoyer(): Promise<void> {
  const donnees = formulaire.valider();
  if (donnees === undefined) {
    const nombre = Object.keys(erreurs.value).length;
    annoncer(`${String(nombre)} ${nombre > 1 ? "champs à corriger" : "champ à corriger"}.`);
    focaliserPremiereErreur();
    return;
  }
  try {
    const son = await modifier.mutateAsync({
      id: props.son.id,
      modification: versModification(donnees),
    });
    annoncer(`« ${son.titre} » enregistré.`);
    emit("enregistre", son);
  } catch (erreur) {
    formulaire.appliquerProbleme(erreur);
    annoncer(erreurGenerale.value ?? "Vérifie les champs signalés.");
    focaliserPremiereErreur();
  }
}

const classeTexte =
  "w-full rounded-md border border-input bg-muted px-3.5 py-3 text-base text-foreground aria-[invalid=true]:border-primary-text";
const classeSelect =
  "h-12 w-full rounded-md border border-input bg-muted px-3.5 text-base text-foreground";
</script>

<template>
  <form
    :aria-label="`Infos de « ${son.titre} »`"
    class="flex flex-col gap-5"
    novalidate
    @submit.prevent="envoyer"
  >
    <ChampFormulaire
      :id="`${prefixe}-titre`"
      etiquette="Titre du son (obligatoire)"
      :erreur="erreurs.titre"
    >
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.titre" required maxlength="100" />
      </template>
    </ChampFormulaire>

    <fieldset
      class="m-0 flex min-w-0 flex-col gap-1 rounded-2xl border border-border bg-card p-1.5"
    >
      <legend class="mb-1.5 text-[13px] font-bold text-foreground-2">Visibilité</legend>
      <label
        v-for="[valeur, visibilite] in VISIBILITES"
        :key="valeur"
        class="flex min-h-[58px] cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-transparent px-3 py-2 has-checked:border-primary has-checked:bg-primary-soft"
      >
        <input
          v-model="valeurs.visibilite"
          type="radio"
          :name="`${prefixe}-visibilite`"
          :value="valeur"
          class="size-5 shrink-0 accent-primary"
        />
        <span>
          <span class="block font-bold">{{ visibilite.libelle }}</span>
          <span class="block text-sm text-muted-foreground">{{ visibilite.description }}</span>
        </span>
      </label>
      <p v-if="erreurs.visibilite" class="m-0 text-xs text-primary-text">
        {{ erreurs.visibilite }}
      </p>
    </fieldset>

    <ChampFormulaire
      v-if="valeurs.visibilite === 'programmee'"
      :id="`${prefixe}-publieLe`"
      etiquette="Date et heure de sortie"
      :erreur="erreurs.publieLe"
    >
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.publieLe" type="datetime-local" />
      </template>
    </ChampFormulaire>

    <ChampFormulaire
      v-if="valeurs.visibilite !== 'privee'"
      :id="`${prefixe}-slug`"
      etiquette="Adresse publique du son"
      aide="Visible sur ta page d’artiste. Les liens de partage, eux, restent privés."
      :erreur="erreurs.slug"
    >
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.slug" placeholder="nuit-blanche" />
      </template>
    </ChampFormulaire>

    <fieldset class="m-0 min-w-0 border-0 p-0">
      <legend class="mb-1.5 text-[13px] font-bold text-foreground-2">
        Ce que tes proches peuvent faire
      </legend>
      <div class="flex flex-col gap-0.5 rounded-2xl border border-border bg-card p-1.5">
        <Interrupteur
          :id="`${prefixe}-commentaires`"
          v-model="valeurs.commentairesAutorises"
          libelle="Commenter le son"
          detail="Des commentaires horodatés, à un instant précis."
        />
        <Interrupteur
          :id="`${prefixe}-votes`"
          v-model="valeurs.votesAutorises"
          libelle="Voter dans les sondages"
          detail="Tes sondages s’affichent sous le lecteur."
        />
        <Interrupteur
          :id="`${prefixe}-telechargement`"
          v-model="valeurs.telechargementAutorise"
          libelle="Télécharger le fichier"
          detail="Désactivé par défaut : l’inédit reste chez toi."
        />
      </div>
    </fieldset>

    <details class="rounded-2xl border border-border bg-card p-4" :open="detailsOuverts">
      <summary class="cursor-pointer font-bold">
        Détails avancés
        <span class="block text-sm font-normal text-muted-foreground">
          Artistes, genre, tags, description, tempo, tonalité, crédits, paroles
        </span>
      </summary>
      <div class="mt-4 flex flex-col gap-4">
        <ChampFormulaire
          :id="`${prefixe}-artistes`"
          etiquette="Artistes principaux"
          aide="Sépare les noms par une virgule."
          :erreur="erreurs.artistes"
        >
          <template #default="{ attributs }">
            <Input v-bind="attributs" v-model="valeurs.artistes" />
          </template>
        </ChampFormulaire>

        <ChampFormulaire :id="`${prefixe}-genre`" etiquette="Genre" :erreur="erreurs.genre">
          <template #default="{ attributs }">
            <select v-bind="attributs" v-model="valeurs.genre" :class="classeSelect">
              <option value="">Choisir un genre</option>
              <option v-for="[valeur, libelle] in GENRES" :key="valeur" :value="valeur">
                {{ libelle }}
              </option>
            </select>
          </template>
        </ChampFormulaire>

        <ChampFormulaire
          :id="`${prefixe}-tags`"
          etiquette="Tags"
          aide="Le genre classe le son, les tags décrivent l’ambiance. Sépare-les par une virgule ; 10 au plus."
          :erreur="erreurs.tags"
        >
          <template #default="{ attributs }">
            <Input v-bind="attributs" v-model="valeurs.tags" placeholder="nuit, chill" />
          </template>
        </ChampFormulaire>

        <ChampFormulaire
          :id="`${prefixe}-description`"
          etiquette="Description"
          :aide="`${String(valeurs.description.length)} / 500`"
          :erreur="erreurs.description"
        >
          <template #default="{ attributs }">
            <textarea
              v-bind="attributs"
              v-model="valeurs.description"
              rows="3"
              maxlength="500"
              :class="classeTexte"
            />
          </template>
        </ChampFormulaire>

        <div class="grid gap-4 sm:grid-cols-2">
          <ChampFormulaire :id="`${prefixe}-tempo`" etiquette="Tempo (BPM)" :erreur="erreurs.tempo">
            <template #default="{ attributs }">
              <Input v-bind="attributs" v-model="valeurs.tempo" inputmode="numeric" />
            </template>
          </ChampFormulaire>
          <ChampFormulaire
            :id="`${prefixe}-tonalite`"
            etiquette="Tonalité"
            :erreur="erreurs.tonalite"
          >
            <template #default="{ attributs }">
              <Input v-bind="attributs" v-model="valeurs.tonalite" placeholder="La mineur" />
            </template>
          </ChampFormulaire>
        </div>

        <ChampFormulaire :id="`${prefixe}-credits`" etiquette="Crédits" :erreur="erreurs.credits">
          <template #default="{ attributs }">
            <textarea v-bind="attributs" v-model="valeurs.credits" rows="2" :class="classeTexte" />
          </template>
        </ChampFormulaire>

        <ChampFormulaire :id="`${prefixe}-paroles`" etiquette="Paroles" :erreur="erreurs.paroles">
          <template #default="{ attributs }">
            <textarea v-bind="attributs" v-model="valeurs.paroles" rows="5" :class="classeTexte" />
          </template>
        </ChampFormulaire>
      </div>
    </details>

    <p v-if="erreurGenerale" role="alert" class="m-0 text-sm text-primary-text">
      {{ erreurGenerale }}
    </p>

    <div>
      <Button type="submit" :disabled="modifier.isPending.value">
        {{ libelleEnvoi ?? "Enregistrer" }}
      </Button>
    </div>
  </form>
</template>
