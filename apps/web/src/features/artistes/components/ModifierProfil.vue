<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import ChoisirImage from "@/shared/ui/ChoisirImage.vue";
import { Input } from "@/shared/ui/input";

import { useModifierProfil, useRemplacerImage } from "../api/requetes";
import { genresDepuisTexte } from "../format";

import type { Artiste, LienExterne } from "../types";

/**
 * Écran 11, « Modifier ton profil » (lignes 26 à 28) : une boîte de dialogue
 * modale native (focus piégé, Échap pour fermer). Les images partent dès
 * qu'elles sont choisies ; le reste à l'enregistrement.
 */
const props = defineProps<{ artiste: Artiste }>();
const emit = defineEmits<{ fermer: [] }>();

const BIO_MAX = 300;
const LIENS_MAX = 5;

const boite = useTemplateRef<HTMLDialogElement>("boite");
const nomScene = ref(props.artiste.nomScene);
const slug = ref(props.artiste.slug);
const ville = ref(props.artiste.ville ?? "");
const genres = ref(props.artiste.genres.join(", "));
const bio = ref(props.artiste.bio ?? "");
const liens = ref<LienExterne[]>(props.artiste.liens.map((lien) => ({ ...lien })));
const erreurs = ref<Record<string, string>>({});
const erreurImage = ref<string>();

const modifier = useModifierProfil();
const remplacerImage = useRemplacerImage();

onMounted(async () => {
  const dialogue = boite.value;
  if (dialogue === null) return;
  if (typeof dialogue.showModal === "function") dialogue.showModal();
  else dialogue.setAttribute("open", "");
  await nextTick();
  document.getElementById("profil-nom")?.focus();
});

function fermer(): void {
  boite.value?.close();
  emit("fermer");
}

async function envoyerImage(image: "photo" | "banniere", fichier: Blob): Promise<void> {
  erreurImage.value = undefined;
  try {
    await remplacerImage.mutateAsync({ image, fichier });
    annoncer(image === "photo" ? "Photo enregistrée." : "Bannière enregistrée.");
  } catch (probleme) {
    erreurImage.value =
      probleme instanceof ProblemeApi ? probleme.message : "L’image n’a pas pu être envoyée.";
  }
}

/** Les erreurs de l'API pointent un champ (« liens », « slug ») : on les remet en face. */
function erreursDepuis(probleme: unknown): Record<string, string> {
  if (!(probleme instanceof ProblemeApi)) return { general: "L’enregistrement a échoué." };
  if (probleme.slug === "adresse-deja-prise") return { slug: probleme.message };
  return Object.keys(probleme.champs).length > 0
    ? { ...probleme.champs }
    : { general: probleme.message };
}

async function enregistrer(): Promise<void> {
  erreurs.value = {};
  try {
    await modifier.mutateAsync({
      nomScene: nomScene.value.trim(),
      slug: slug.value.trim(),
      ville: ville.value.trim() === "" ? null : ville.value.trim(),
      genres: genresDepuisTexte(genres.value),
      bio: bio.value.trim() === "" ? null : bio.value.trim(),
      liens: liens.value
        .map((lien) => ({ libelle: lien.libelle.trim(), url: lien.url.trim() }))
        .filter((lien) => lien.libelle !== "" || lien.url !== ""),
    });
    annoncer("Profil enregistré.");
    fermer();
  } catch (probleme) {
    erreurs.value = erreursDepuis(probleme);
  }
}

function ajouterLien(): void {
  if (liens.value.length < LIENS_MAX) liens.value.push({ libelle: "", url: "https://" });
}
</script>

<template>
  <dialog
    ref="boite"
    aria-labelledby="titre-modifier-profil"
    class="m-auto w-[min(640px,calc(100%-48px))] rounded-3xl border border-input bg-background p-0 text-foreground backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    @cancel.prevent="fermer"
  >
    <form class="flex flex-col gap-4.5 px-6 pt-5.5 pb-6" novalidate @submit.prevent="enregistrer">
      <div class="flex items-center gap-3">
        <h2 id="titre-modifier-profil" class="m-0 flex-auto text-[22px] font-extrabold">
          Modifier ton profil
        </h2>
        <Button variante="secondaire" type="button" @click="fermer">Fermer</Button>
      </div>

      <fieldset class="m-0 flex flex-wrap gap-4 border-0 p-0">
        <legend class="sr-only">Images</legend>
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-bold">Photo de profil</span>
          <ChoisirImage
            id="profil-photo"
            libelle="Choisir une photo"
            titre-recadrage="Recadrer ta photo"
            :sortie="800"
            :en-cours="remplacerImage.isPending.value"
            @choisie="envoyerImage('photo', $event)"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-bold">Bannière</span>
          <ChoisirImage
            id="profil-banniere"
            libelle="Choisir une bannière"
            titre-recadrage="Recadrer ta bannière"
            :ratio="3"
            :sortie="1800"
            :en-cours="remplacerImage.isPending.value"
            @choisie="envoyerImage('banniere', $event)"
          />
        </div>
        <p v-if="erreurImage" role="alert" class="m-0 w-full text-sm font-bold text-danger-text">
          {{ erreurImage }}
        </p>
        <p class="m-0 w-full text-[13px] text-muted-foreground">
          JPG, PNG ou WebP : tu recadres l’image avant l’envoi.
        </p>
      </fieldset>

      <ChampFormulaire
        id="profil-nom"
        etiquette="Nom d’artiste (obligatoire)"
        :erreur="erreurs.nomScene"
      >
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="nomScene" maxlength="60" autocomplete="off" />
        </template>
      </ChampFormulaire>
      <ChampFormulaire
        id="profil-slug"
        etiquette="Adresse de ta page"
        aide="Minuscules, chiffres et tirets. L’ancienne adresse cessera de marcher."
        :erreur="erreurs.slug"
      >
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="slug" maxlength="40" autocomplete="off" />
        </template>
      </ChampFormulaire>
      <ChampFormulaire id="profil-ville" etiquette="Ville" :erreur="erreurs.ville">
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="ville" maxlength="60" autocomplete="address-level2" />
        </template>
      </ChampFormulaire>
      <ChampFormulaire
        id="profil-genres"
        etiquette="Genres"
        aide="Sépare-les par des virgules, 5 au plus."
        :erreur="erreurs.genres"
      >
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="genres" autocomplete="off" />
        </template>
      </ChampFormulaire>
      <ChampFormulaire
        id="profil-bio"
        etiquette="Bio"
        :aide="`${bio.length} / ${BIO_MAX} caractères`"
        :erreur="erreurs.bio"
      >
        <template #default="{ attributs }">
          <textarea
            v-bind="attributs"
            v-model="bio"
            :maxlength="BIO_MAX"
            rows="3"
            class="w-full rounded-md border border-input bg-muted px-3.5 py-3 text-base text-foreground"
          />
        </template>
      </ChampFormulaire>

      <fieldset class="m-0 flex flex-col gap-3 border-0 p-0">
        <legend class="mb-1.5 text-sm font-bold">Liens</legend>
        <div v-for="(lien, index) in liens" :key="index" class="flex flex-wrap gap-2">
          <label :for="`lien-libelle-${index}`" class="sr-only">Nom du lien {{ index + 1 }}</label>
          <Input
            :id="`lien-libelle-${index}`"
            v-model="lien.libelle"
            placeholder="Instagram"
            maxlength="30"
            class="flex-[1_1_140px]"
          />
          <label :for="`lien-url-${index}`" class="sr-only">Adresse du lien {{ index + 1 }}</label>
          <Input
            :id="`lien-url-${index}`"
            v-model="lien.url"
            type="url"
            maxlength="2048"
            class="flex-[2_1_220px]"
            :aria-invalid="erreurs.liens ? 'true' : undefined"
            :aria-describedby="erreurs.liens ? 'liens-erreur' : undefined"
          />
          <Button variante="secondaire" type="button" @click="liens.splice(index, 1)">
            Retirer<span class="sr-only"> le lien {{ index + 1 }}</span>
          </Button>
        </div>
        <p v-if="erreurs.liens" id="liens-erreur" class="m-0 text-sm font-bold text-danger-text">
          {{ erreurs.liens }}
        </p>
        <div>
          <Button
            v-if="liens.length < LIENS_MAX"
            variante="secondaire"
            type="button"
            @click="ajouterLien"
          >
            Ajouter un lien
          </Button>
        </div>
      </fieldset>

      <p v-if="erreurs.general" role="alert" class="m-0 text-sm font-bold text-danger-text">
        {{ erreurs.general }}
      </p>
      <div class="flex justify-end gap-2">
        <Button variante="secondaire" type="button" @click="fermer">Annuler</Button>
        <Button type="submit" :disabled="modifier.isPending.value">Enregistrer</Button>
      </div>
    </form>
  </dialog>
</template>
