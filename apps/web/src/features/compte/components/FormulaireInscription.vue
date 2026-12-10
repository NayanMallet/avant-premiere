<script setup lang="ts">
import { computed } from "vue";

import { useFormulaire } from "@/shared/lib/formulaire";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import { Input } from "@/shared/ui/input";

import { useInscription } from "../api/requetes";
import { MOT_DE_PASSE_MIN, schemaInscription } from "../schemas";

import ChampMotDePasse from "./ChampMotDePasse.vue";

const emit = defineEmits<{ inscrit: [] }>();

const formulaire = useFormulaire(schemaInscription, {
  nom: "",
  email: "",
  motDePasse: "",
  cgu: false as true,
});
const { valeurs, erreurs, erreurGenerale } = formulaire;
const inscription = useInscription();

/** Les règles du mot de passe, cochées au fil de la saisie (maquette, écran 15 bis). */
const regles = computed(() => {
  const respectee = Array.from(valeurs.motDePasse).length >= MOT_DE_PASSE_MIN;
  return [{ libelle: `${String(MOT_DE_PASSE_MIN)} caractères minimum`, respectee }];
});

/** Le prénom du contrat est, pour un artiste, son nom d'artiste (écart Q6). */
const CHAMPS_API: Readonly<Record<string, string>> = { prenom: "nom" };

async function envoyer(): Promise<void> {
  const donnees = formulaire.valider();
  if (donnees === undefined) {
    const champs = Object.keys(erreurs.value);
    annoncer(
      `${String(champs.length)} ${champs.length > 1 ? "champs à corriger" : "champ à corriger"}.`,
    );
    document.getElementById(`inscription-${champs[0] ?? "nom"}`)?.focus();
    return;
  }
  try {
    await inscription.mutateAsync(donnees);
    emit("inscrit");
  } catch (erreur) {
    formulaire.appliquerProbleme(erreur, CHAMPS_API);
    annoncer(erreurGenerale.value ?? "Vérifie les champs signalés.");
  }
}
</script>

<template>
  <form
    aria-label="Créer un compte"
    class="flex flex-col gap-4"
    novalidate
    @submit.prevent="envoyer"
  >
    <ChampFormulaire
      id="inscription-nom"
      etiquette="Nom d’artiste"
      aide="Le nom que verront tes proches."
      :erreur="erreurs.nom"
    >
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.nom" type="text" autocomplete="nickname" />
      </template>
    </ChampFormulaire>

    <ChampFormulaire id="inscription-email" etiquette="Adresse e-mail" :erreur="erreurs.email">
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.email" type="email" autocomplete="email" />
      </template>
    </ChampFormulaire>

    <div>
      <ChampFormulaire
        id="inscription-motDePasse"
        etiquette="Mot de passe"
        :erreur="erreurs.motDePasse"
      >
        <template #default="{ attributs }">
          <ChampMotDePasse
            v-bind="attributs"
            v-model="valeurs.motDePasse"
            autocomplete="new-password"
          />
        </template>
      </ChampFormulaire>
      <ul class="m-0 mt-1 flex list-none flex-col gap-1 p-0" aria-label="Règles du mot de passe">
        <li
          v-for="regle in regles"
          :key="regle.libelle"
          class="flex items-center gap-2 text-[13px] leading-[18px]"
          :class="regle.respectee ? 'text-success-text' : 'text-muted-foreground'"
        >
          <span
            aria-hidden="true"
            class="flex size-[18px] items-center justify-center rounded-full text-xs font-extrabold"
            :class="regle.respectee ? 'bg-success-soft' : 'bg-muted-2 text-foreground-2'"
            >{{ regle.respectee ? "✓" : "·" }}</span
          >
          {{ regle.libelle
          }}<span class="sr-only">{{
            regle.respectee ? " : respecté" : " : pas encore respecté"
          }}</span>
        </li>
      </ul>
    </div>

    <div>
      <label
        class="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm leading-5 text-foreground-2"
      >
        <input
          id="inscription-cgu"
          v-model="valeurs.cgu"
          type="checkbox"
          class="mt-0.5 size-5 shrink-0 accent-primary"
          :aria-invalid="erreurs.cgu !== undefined"
          aria-describedby="inscription-cgu-message"
        />
        <span>J’accepte les conditions d’utilisation et la politique de confidentialité.</span>
      </label>
      <p id="inscription-cgu-message" class="m-0 text-xs text-primary-text">
        {{ erreurs.cgu ?? "" }}
      </p>
    </div>

    <p
      v-if="erreurGenerale"
      role="alert"
      class="m-0 rounded-md bg-primary-soft px-3.5 py-2.5 text-sm text-foreground"
    >
      {{ erreurGenerale }}
    </p>

    <Button type="submit" :disabled="inscription.isPending.value">
      {{ inscription.isPending.value ? "Création…" : "Créer mon compte" }}
    </Button>
  </form>
</template>
