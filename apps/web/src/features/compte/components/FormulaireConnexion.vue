<script setup lang="ts">
import { useFormulaire } from "@/shared/lib/formulaire";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";

import { useConnexion } from "../api/requetes";
import { schemaConnexion } from "../schemas";

import ChampMotDePasse from "./ChampMotDePasse.vue";

const emit = defineEmits<{ connecte: []; oubli: [email: string] }>();

const formulaire = useFormulaire(schemaConnexion, { email: "", motDePasse: "" });
const { valeurs, erreurs, erreurGenerale } = formulaire;
const connexion = useConnexion();

async function envoyer(): Promise<void> {
  const donnees = formulaire.valider();
  if (donnees === undefined) {
    const nombre = Object.keys(erreurs.value).length;
    annoncer(`${String(nombre)} ${nombre > 1 ? "champs à corriger" : "champ à corriger"}.`);
    document.getElementById(`connexion-${Object.keys(erreurs.value)[0] ?? "email"}`)?.focus();
    return;
  }
  try {
    await connexion.mutateAsync(donnees);
    annoncer("Tu es connecté.");
    emit("connecte");
  } catch (erreur) {
    formulaire.appliquerProbleme(erreur);
    annoncer(erreurGenerale.value ?? "Vérifie les champs signalés.");
  }
}
</script>

<template>
  <form aria-label="Se connecter" class="flex flex-col gap-4" novalidate @submit.prevent="envoyer">
    <ChampFormulaire id="connexion-email" etiquette="Adresse e-mail" :erreur="erreurs.email">
      <template #default="{ attributs }">
        <Input v-bind="attributs" v-model="valeurs.email" type="email" autocomplete="email" />
      </template>
    </ChampFormulaire>

    <ChampFormulaire
      id="connexion-motDePasse"
      etiquette="Mot de passe"
      :erreur="erreurs.motDePasse"
    >
      <template #etiquette>
        <div class="flex items-baseline justify-between">
          <Label for="connexion-motDePasse">Mot de passe</Label>
          <Button variante="lien" type="button" @click="emit('oubli', valeurs.email)"
            >Mot de passe oublié ?</Button
          >
        </div>
      </template>
      <template #default="{ attributs }">
        <ChampMotDePasse
          v-bind="attributs"
          v-model="valeurs.motDePasse"
          autocomplete="current-password"
        />
      </template>
    </ChampFormulaire>

    <p
      v-if="erreurGenerale"
      role="alert"
      class="m-0 rounded-md bg-primary-soft px-3.5 py-2.5 text-sm text-foreground"
    >
      {{ erreurGenerale }}
    </p>

    <Button type="submit" :disabled="connexion.isPending.value">
      {{ connexion.isPending.value ? "Connexion…" : "Se connecter" }}
    </Button>
  </form>
</template>
