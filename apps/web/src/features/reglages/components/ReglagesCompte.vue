<script setup lang="ts">
import { nextTick, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import { Input } from "@/shared/ui/input";

import { useChangerEmail, useChangerLangue, useChangerMotDePasse } from "../api/requetes";

import type { components } from "@avant-premiere/contract";

type Compte = components["schemas"]["Compte"];
type Langue = NonNullable<Compte["langue"]>;

/** Écran 12, section « Compte » : adresse e-mail, mot de passe, langue. */
const props = defineProps<{ compte: Compte }>();

const LANGUES: readonly { valeur: Langue; libelle: string }[] = [
  { valeur: "fr", libelle: "Français" },
  { valeur: "en", libelle: "English" },
  { valeur: "es", libelle: "Español" },
];

const changerEmail = useChangerEmail();
const emailOuvert = ref(false);
const nouvelEmail = ref("");
const erreurEmail = ref<string>();
const emailEnAttente = ref<string>();

const changerMotDePasse = useChangerMotDePasse();
const motDePasseOuvert = ref(false);
const ancien = ref("");
const nouveau = ref("");
const erreurAncien = ref<string>();
const erreurNouveau = ref<string>();
const motDePasseChange = ref(false);

const changerLangue = useChangerLangue();

function message(probleme: unknown, parDefaut: string): string {
  return probleme instanceof ProblemeApi ? probleme.message : parDefaut;
}

async function ouvrirEmail(): Promise<void> {
  emailOuvert.value = true;
  nouvelEmail.value = "";
  erreurEmail.value = undefined;
  await nextTick();
  document.getElementById("nouvel-email")?.focus();
}

async function envoyerEmail(): Promise<void> {
  erreurEmail.value = undefined;
  try {
    await changerEmail.mutateAsync(nouvelEmail.value.trim());
    emailEnAttente.value = nouvelEmail.value.trim().toLowerCase();
    emailOuvert.value = false;
    annoncer(
      `Un lien de confirmation a été envoyé à ${emailEnAttente.value}. L’adresse change une fois le lien ouvert.`,
    );
  } catch (probleme) {
    erreurEmail.value = message(probleme, "L’envoi a échoué. Réessaie.");
    annoncer(erreurEmail.value);
  }
}

async function envoyerMotDePasse(): Promise<void> {
  erreurAncien.value = undefined;
  erreurNouveau.value = undefined;
  try {
    await changerMotDePasse.mutateAsync({ ancien: ancien.value, nouveau: nouveau.value });
    motDePasseOuvert.value = false;
    motDePasseChange.value = true;
    ancien.value = "";
    nouveau.value = "";
    annoncer("Mot de passe changé. Tes autres appareils sont déconnectés.");
  } catch (probleme) {
    if (probleme instanceof ProblemeApi && probleme.slug === "mot-de-passe-incorrect") {
      erreurAncien.value = probleme.message;
    } else {
      erreurNouveau.value = message(probleme, "Le changement a échoué. Réessaie.");
    }
    annoncer(erreurAncien.value ?? erreurNouveau.value ?? "");
  }
}

async function choisirLangue(evenement: Event): Promise<void> {
  const langue = (evenement.target as HTMLSelectElement).value as Langue;
  try {
    await changerLangue.mutateAsync(langue);
    annoncer("Langue enregistrée.");
  } catch (probleme) {
    annoncer(message(probleme, "L’enregistrement a échoué."));
  }
}

const classeLigne = "flex flex-wrap items-center gap-3 py-4";
</script>

<template>
  <section
    id="compte"
    aria-labelledby="titre-compte"
    class="flex flex-col rounded-[22px] border border-border bg-card px-5 py-2 sm:px-6"
  >
    <h2 id="titre-compte" class="m-0 pt-3 text-xl font-extrabold">Compte</h2>
    <div class="divide-y divide-border">
      <div :class="classeLigne">
        <div class="min-w-0 flex-auto">
          <p id="libelle-email" class="m-0 text-[15px] font-bold">Adresse e-mail</p>
          <p class="m-0 text-sm break-all text-muted-foreground">
            {{ props.compte.email }}
            <template v-if="emailEnAttente">
              · en attente de confirmation pour {{ emailEnAttente }}
            </template>
          </p>
        </div>
        <Button
          v-if="!emailOuvert"
          variante="secondaire"
          type="button"
          aria-describedby="libelle-email"
          @click="ouvrirEmail"
        >
          Modifier
        </Button>
        <form
          v-else
          class="flex w-full flex-col gap-3"
          novalidate
          aria-label="Changer d’adresse e-mail"
          @submit.prevent="envoyerEmail"
        >
          <ChampFormulaire
            id="nouvel-email"
            etiquette="Nouvelle adresse e-mail"
            aide="On t’envoie un lien de confirmation à cette adresse."
            :erreur="erreurEmail"
          >
            <template #default="{ attributs }">
              <Input
                v-bind="attributs"
                v-model="nouvelEmail"
                type="email"
                autocomplete="email"
                maxlength="254"
                @keydown.escape="emailOuvert = false"
              />
            </template>
          </ChampFormulaire>
          <div class="flex gap-2">
            <Button type="submit" :disabled="changerEmail.isPending.value">Enregistrer</Button>
            <Button variante="secondaire" type="button" @click="emailOuvert = false">
              Annuler
            </Button>
          </div>
        </form>
      </div>

      <div :class="classeLigne">
        <div class="min-w-0 flex-auto">
          <p id="libelle-mot-de-passe" class="m-0 text-[15px] font-bold">Mot de passe</p>
          <p class="m-0 text-sm text-muted-foreground">
            {{
              motDePasseChange
                ? "Changé. Tes autres appareils sont déconnectés."
                : "Au moins 12 caractères."
            }}
          </p>
        </div>
        <Button
          v-if="!motDePasseOuvert"
          variante="secondaire"
          type="button"
          @click="motDePasseOuvert = true"
        >
          Changer le mot de passe
        </Button>
        <form
          v-else
          class="flex w-full flex-col gap-3"
          novalidate
          aria-label="Changer le mot de passe"
          @submit.prevent="envoyerMotDePasse"
        >
          <ChampFormulaire
            id="ancien-mot-de-passe"
            etiquette="Mot de passe actuel"
            :erreur="erreurAncien"
          >
            <template #default="{ attributs }">
              <Input
                v-bind="attributs"
                v-model="ancien"
                type="password"
                autocomplete="current-password"
              />
            </template>
          </ChampFormulaire>
          <ChampFormulaire
            id="nouveau-mot-de-passe"
            etiquette="Nouveau mot de passe"
            aide="Au moins 12 caractères. Tes autres appareils seront déconnectés."
            :erreur="erreurNouveau"
          >
            <template #default="{ attributs }">
              <Input
                v-bind="attributs"
                v-model="nouveau"
                type="password"
                autocomplete="new-password"
              />
            </template>
          </ChampFormulaire>
          <div class="flex gap-2">
            <Button type="submit" :disabled="changerMotDePasse.isPending.value">
              Changer le mot de passe
            </Button>
            <Button variante="secondaire" type="button" @click="motDePasseOuvert = false">
              Annuler
            </Button>
          </div>
        </form>
      </div>

      <div :class="classeLigne">
        <div class="min-w-0 flex-auto">
          <label for="langue" class="m-0 block text-[15px] font-bold">Langue de l’interface</label>
          <p id="langue-aide" class="m-0 text-sm text-muted-foreground">
            Tes proches voient la page dans la langue de leur navigateur.
          </p>
        </div>
        <select
          id="langue"
          aria-describedby="langue-aide"
          class="h-12 rounded-md border border-input bg-muted px-3.5 text-base text-foreground"
          :value="props.compte.langue ?? 'fr'"
          @change="choisirLangue"
        >
          <option v-for="langue in LANGUES" :key="langue.valeur" :value="langue.valeur">
            {{ langue.libelle }}
          </option>
        </select>
      </div>
    </div>
  </section>
</template>
