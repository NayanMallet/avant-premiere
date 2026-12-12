<script setup lang="ts">
import { computed, reactive, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { useLecteurStudio } from "@/shared/lecture/studio";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import Icone from "@/shared/ui/Icone.vue";
import { Input } from "@/shared/ui/input";

import {
  useAjouterVersion,
  useComparaisonVersions,
  useModifierSon,
  useOrdonnerVersions,
  useRemplacerAudio,
  useRenommerVersion,
  useSupprimerVersion,
  useVersions,
} from "../api/requetes";
import { EXTENSIONS_AUDIO, formaterDuree, refusFichierAudio, typeAudio } from "../format";

import BadgeStatut from "./BadgeStatut.vue";
import EcouteComparee from "./EcouteComparee.vue";

import type { TypeAudio } from "../format";
import type { Son, VersionListee } from "../types";

/**
 * Écran 9, onglet Versions : les mixes d'un même son. Toutes les versions
 * ont la même durée à 1 s près (R5) ; un fichier déjà écouté ne se remplace
 * plus (R7) ; la principale ouvre l'écoute et ne se supprime pas.
 */
const props = defineProps<{ son: Son }>();

const versions = useVersions(() => props.son.id);
const modifierSon = useModifierSon();
const ordonner = useOrdonnerVersions();
const remplacer = useRemplacerAudio();
const renommer = useRenommerVersion();
const supprimer = useSupprimerVersion();
const ajouter = useAjouterVersion();

const liste = computed<readonly VersionListee[]>(() => versions.data.value ?? []);

// Les chiffres de chaque version (ligne 76) ; un son sans écoute n'en a pas encore.
const comparaison = useComparaisonVersions(() => props.son.id);
function chiffres(versionId: string): string | undefined {
  const ligne = comparaison.data.value?.versions.find((v) => v.versionId === versionId);
  if (ligne === undefined || ligne.ecoutes === 0) return undefined;
  const taux =
    ligne.tauxEcouteComplete === null
      ? ""
      : ` · ${String(Math.round(ligne.tauxEcouteComplete * 100))} % jusqu’au bout`;
  return `${String(ligne.ecoutes)} écoutes · ${String(ligne.votes)} votes${taux} · ${String(ligne.reecoutes)} réécoutes`;
}

const lecteur = useLecteurStudio();
function ecouterVersion(version: VersionListee): void {
  lecteur.jouer({
    sonId: props.son.id,
    titre: props.son.titre,
    sousTitre: `${props.son.artiste.nomScene} · ${version.libelle}`,
    pochetteUrl: props.son.pochetteUrl ?? null,
    dureeMs: props.son.dureeMs ?? 0,
    versions: liste.value
      .filter(({ statut }) => statut === "pret")
      .map(({ id, libelle }) => ({ id, libelle })),
    versionId: version.id,
    lien: { vers: `/sons/${props.son.id}/statistiques`, libelle: "Statistiques" },
  });
}
/** Message propre à chaque version (refus de l'API, confirmation…), annoncé aussi. */
const messages = reactive(new Map<string, string>());
const aSupprimer = ref<string>();
const enRenommage = ref<string>();
const nouveauLibelle = ref("");

function signaler(versionId: string, erreur: unknown): void {
  const message = erreur instanceof ProblemeApi ? erreur.message : "L'action a échoué. Réessaie.";
  messages.set(versionId, message);
  annoncer(message);
}

async function definirPrincipale(version: VersionListee): Promise<void> {
  try {
    await modifierSon.mutateAsync({
      id: props.son.id,
      modification: { versionPrincipaleId: version.id },
    });
    annoncer(`« ${version.libelle} » est la version principale.`);
  } catch (erreur) {
    signaler(version.id, erreur);
  }
}

async function deplacer(index: number, sens: -1 | 1): Promise<void> {
  const ordre = liste.value.map((version) => version.id);
  const cible = index + sens;
  const [courante, voisine] = [ordre[index], ordre[cible]];
  if (courante === undefined || voisine === undefined) return;
  ordre[index] = voisine;
  ordre[cible] = courante;
  try {
    await ordonner.mutateAsync({ sonId: props.son.id, versions: ordre });
    annoncer(`Version déplacée en position ${String(cible + 1)}.`);
  } catch (erreur) {
    signaler(courante, erreur);
  }
}

async function remplacerFichier(version: VersionListee, evenement: Event): Promise<void> {
  const champ = evenement.target as HTMLInputElement;
  const fichier = champ.files?.[0];
  champ.value = "";
  if (fichier === undefined) return;
  messages.delete(version.id);
  const refus = refusFichierAudio(fichier);
  const type = typeAudio(fichier);
  if (refus !== undefined || type === undefined) {
    messages.set(version.id, refus ?? "");
    annoncer(refus ?? "");
    return;
  }
  try {
    await remplacer.mutateAsync({ versionId: version.id, fichier, type });
    annoncer(`Fichier de « ${version.libelle} » remplacé.`);
  } catch (erreur) {
    signaler(version.id, erreur);
  }
}

function commencerRenommage(version: VersionListee): void {
  enRenommage.value = version.id;
  nouveauLibelle.value = version.libelle;
}

async function validerRenommage(version: VersionListee): Promise<void> {
  const libelle = nouveauLibelle.value.trim();
  if (libelle === "" || libelle.length > 60) {
    messages.set(version.id, "Un nom de 1 à 60 caractères.");
    return;
  }
  try {
    await renommer.mutateAsync({ versionId: version.id, libelle });
    enRenommage.value = undefined;
    messages.delete(version.id);
    annoncer(`Version renommée « ${libelle} ».`);
  } catch (erreur) {
    signaler(version.id, erreur);
  }
}

async function confirmerSuppression(version: VersionListee): Promise<void> {
  try {
    await supprimer.mutateAsync(version.id);
    aSupprimer.value = undefined;
    annoncer(`Version « ${version.libelle} » supprimée.`);
  } catch (erreur) {
    aSupprimer.value = undefined;
    signaler(version.id, erreur);
  }
}

// Ajout d'une version : un nom et un fichier de même durée que la principale.
const libelleAjout = ref("");
const fichierAjout = ref<File>();
const erreurAjout = ref<string>();
const selecteurAjout = ref<HTMLInputElement>();

/** Le nom et le fichier de la nouvelle version, ou la raison du refus. */
function demandeAjout(): { libelle: string; fichier: File; type: TypeAudio } | { refus: string } {
  const libelle = libelleAjout.value.trim();
  const fichier = fichierAjout.value;
  if (libelle === "" || libelle.length > 60) return { refus: "Un nom de 1 à 60 caractères." };
  if (fichier === undefined) return { refus: "Choisis le fichier de ce mix." };
  const type = typeAudio(fichier);
  const refus = refusFichierAudio(fichier);
  if (refus !== undefined || type === undefined) return { refus: refus ?? "" };
  return { libelle, fichier, type };
}

async function ajouterVersion(): Promise<void> {
  const demande = demandeAjout();
  erreurAjout.value = "refus" in demande ? demande.refus : undefined;
  if ("refus" in demande) {
    annoncer(`Version refusée : ${demande.refus}`);
    return;
  }
  try {
    await ajouter.mutateAsync({ sonId: props.son.id, ...demande });
    annoncer(`Version « ${demande.libelle} » ajoutée ; préparation de l'écoute.`);
    libelleAjout.value = "";
    fichierAjout.value = undefined;
    if (selecteurAjout.value !== undefined) selecteurAjout.value.value = "";
  } catch (erreur) {
    erreurAjout.value =
      erreur instanceof ProblemeApi ? erreur.message : "L'envoi a échoué. Réessaie.";
    annoncer(`Version refusée : ${erreurAjout.value}`);
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="m-0 max-w-prose text-[15px] text-foreground-2">
      Les versions partagent le même lien, les mêmes commentaires et le même sondage. Tes proches
      passent de l’une à l’autre pendant l’écoute, sans perdre leur place.
    </p>

    <EcouteComparee v-if="liste.length > 0" :son="son" :versions="liste" />

    <section aria-labelledby="titre-versions" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titre-versions" class="m-0 text-xl font-extrabold">
          Versions <span class="text-muted-foreground">{{ liste.length }}</span>
        </h2>
        <p class="m-0 text-[13px] text-muted-foreground">
          L’ordre est celui du menu de tes proches.
        </p>
      </div>

      <p v-if="versions.isError.value" role="alert" class="m-0 text-sm text-primary-text">
        {{ versions.error.value?.message }}
      </p>

      <ol class="m-0 flex list-none flex-col gap-2 p-0">
        <li
          v-for="(version, index) in liste"
          :key="version.id"
          class="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-4"
          :aria-labelledby="`version-${version.id}`"
        >
          <div class="flex flex-wrap items-center gap-3">
            <span
              class="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold tabular-nums"
              >{{ index + 1 }}</span
            >
            <div class="min-w-0 flex-1">
              <h3 :id="`version-${version.id}`" class="m-0 truncate text-base font-extrabold">
                {{ version.libelle }}
              </h3>
              <p
                class="m-0 mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground"
              >
                <BadgeStatut :statut="version.statut" />
                <span class="tabular-nums"
                  ><span class="sr-only">Durée :</span>{{ formaterDuree(version.dureeMs) }}</span
                >
                <span v-if="chiffres(version.id)" class="tabular-nums"
                  >· {{ chiffres(version.id) }}</span
                >
              </p>
            </div>
            <span
              v-if="version.principale"
              class="inline-flex h-8 items-center gap-1.5 rounded-2xl bg-primary-soft px-3 text-[13px] font-extrabold text-primary-text"
              ><span aria-hidden="true">★</span><span>Version principale</span></span
            >
            <Button
              v-else
              variante="secondaire"
              type="button"
              :disabled="version.statut !== 'pret' && son.visibilite !== 'privee'"
              :aria-label="`Définir comme principale « ${version.libelle} »`"
              @click="definirPrincipale(version)"
            >
              Définir comme principale
            </Button>
          </div>

          <form
            v-if="enRenommage === version.id"
            class="flex flex-wrap items-end gap-2"
            :aria-label="`Renommer « ${version.libelle} »`"
            @submit.prevent="validerRenommage(version)"
          >
            <ChampFormulaire
              :id="`renommer-${version.id}`"
              etiquette="Nouveau nom de la version"
              class="flex-1"
            >
              <template #default="{ attributs }">
                <Input v-bind="attributs" v-model="nouveauLibelle" maxlength="60" />
              </template>
            </ChampFormulaire>
            <Button variante="secondaire" type="submit">Renommer</Button>
            <Button variante="secondaire" type="button" @click="enRenommage = undefined">
              Annuler
            </Button>
          </form>

          <div
            v-else-if="aSupprimer === version.id"
            role="group"
            :aria-label="`Supprimer « ${version.libelle} » ?`"
            class="flex flex-wrap items-center gap-2 rounded-xl bg-primary-soft p-3"
          >
            <span class="flex-1 text-sm">
              Supprimer « {{ version.libelle }} » ? Son fichier est effacé.
            </span>
            <Button variante="secondaire" type="button" @click="aSupprimer = undefined">
              Annuler
            </Button>
            <Button type="button" @click="confirmerSuppression(version)">
              Supprimer la version
            </Button>
          </div>

          <div v-else class="flex flex-wrap items-center gap-2">
            <Button
              variante="secondaire"
              type="button"
              :disabled="version.statut !== 'pret'"
              :aria-label="`Écouter « ${version.libelle} »`"
              @click="ecouterVersion(version)"
            >
              <Icone nom="lecture" :taille="16" />
              Écouter
            </Button>
            <Button
              variante="secondaire"
              type="button"
              :aria-label="`Renommer « ${version.libelle} »`"
              @click="commencerRenommage(version)"
            >
              Renommer
            </Button>
            <input
              :id="`remplacer-${version.id}`"
              type="file"
              :accept="EXTENSIONS_AUDIO"
              :aria-label="`Remplacer le fichier de « ${version.libelle} »`"
              class="peer sr-only"
              @change="remplacerFichier(version, $event)"
            />
            <label
              :for="`remplacer-${version.id}`"
              class="inline-flex min-h-11 cursor-pointer items-center rounded-[22px] border border-input bg-muted px-4 text-sm font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:bg-muted-2"
            >
              Remplacer le fichier
            </label>
            <div v-if="!version.principale" class="ml-auto flex items-center gap-1">
              <Button
                variante="icone"
                type="button"
                :disabled="index <= 1"
                :aria-label="`Monter « ${version.libelle} »`"
                @click="deplacer(index, -1)"
              >
                <Icone nom="haut" :taille="18" />
              </Button>
              <Button
                variante="icone"
                type="button"
                :disabled="index >= liste.length - 1"
                :aria-label="`Descendre « ${version.libelle} »`"
                @click="deplacer(index, 1)"
              >
                <Icone nom="haut" :taille="18" class="rotate-180" />
              </Button>
              <Button
                variante="icone"
                type="button"
                class="text-primary-text"
                :aria-label="`Supprimer « ${version.libelle} »`"
                @click="aSupprimer = version.id"
              >
                <Icone nom="corbeille" :taille="18" />
              </Button>
            </div>
          </div>

          <p v-if="messages.has(version.id)" role="alert" class="m-0 text-sm text-primary-text">
            {{ messages.get(version.id) }}
          </p>
        </li>
      </ol>
    </section>

    <form
      aria-labelledby="titre-ajout-version"
      class="flex flex-col gap-4 rounded-2xl border border-dashed border-input p-4"
      novalidate
      @submit.prevent="ajouterVersion"
    >
      <h2 id="titre-ajout-version" class="m-0 text-lg font-extrabold">Ajouter une version</h2>
      <p class="m-0 text-sm text-muted-foreground">
        Un autre mix du même son. Même durée obligatoire, à 1 seconde près : toutes les versions
        sont calées sur le début du son.
      </p>
      <ChampFormulaire :id="`ajout-libelle-${son.id}`" etiquette="Nom de la version">
        <template #default="{ attributs }">
          <Input v-bind="attributs" v-model="libelleAjout" maxlength="60" placeholder="Mix 2" />
        </template>
      </ChampFormulaire>
      <div class="flex flex-wrap items-center gap-3">
        <input
          :id="`ajout-fichier-${son.id}`"
          ref="selecteurAjout"
          type="file"
          :accept="EXTENSIONS_AUDIO"
          class="peer sr-only"
          @change="fichierAjout = ($event.target as HTMLInputElement).files?.[0]"
        />
        <label
          :for="`ajout-fichier-${son.id}`"
          class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[22px] border border-input bg-muted px-4 text-sm font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring hover:bg-muted-2"
        >
          <Icone nom="plus" :taille="16" />
          Fichier du mix
        </label>
        <span class="text-[13px] text-muted-foreground">
          {{ fichierAjout?.name ?? "Aucun fichier choisi" }}
        </span>
      </div>
      <p v-if="erreurAjout" role="alert" class="m-0 text-sm text-primary-text">
        Version refusée. {{ erreurAjout }}
      </p>
      <div>
        <Button type="submit" :disabled="ajouter.isPending.value">
          {{ ajouter.isPending.value ? "Envoi…" : "Ajouter la version" }}
        </Button>
      </div>
    </form>
  </div>
</template>
