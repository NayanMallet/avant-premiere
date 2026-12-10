<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "reka-ui";
import { ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import { Button } from "@/shared/ui/button";

import { useSon, useSupprimerSon } from "../api/requetes";
import { formaterDuree, LIBELLES_VISIBILITE } from "../format";

import BadgeStatut from "./BadgeStatut.vue";
import ChampPochette from "./ChampPochette.vue";
import FormulaireInfosSon from "./FormulaireInfosSon.vue";
import GestionVersions from "./GestionVersions.vue";

/** Écran 9 : modifier un son, ses infos et ses versions. */
const props = defineProps<{ id: string }>();
const emit = defineEmits<{ supprime: [] }>();
/** L'onglet « Partages » vient d'une autre fonctionnalité : la page le passe en slot. */
defineSlots<{
  partages?: (portee: { sonId: string; titre: string; pret: boolean }) => unknown;
}>();

const son = useSon(() => props.id);
const supprimer = useSupprimerSon();
const onglet = ref("infos");
const confirmation = ref(false);
const erreurSuppression = ref<string>();

async function supprimerSon(titre: string): Promise<void> {
  try {
    await supprimer.mutateAsync(props.id);
    annoncer(`« ${titre} » supprimé.`);
    emit("supprime");
  } catch (erreur) {
    erreurSuppression.value =
      erreur instanceof ProblemeApi ? erreur.message : "La suppression a échoué. Réessaie.";
  }
}

const classeOnglet =
  "min-h-11 rounded-[22px] px-4 text-sm font-bold text-foreground-2 data-[state=active]:bg-inverse data-[state=active]:text-inverse-foreground";
</script>

<template>
  <div
    v-if="son.isPending.value"
    class="h-40 animate-pulse rounded-[20px] bg-muted"
    aria-hidden="true"
  />

  <div v-else-if="son.isError.value" class="flex flex-col gap-3">
    <h1 class="m-0 text-3xl font-extrabold">Son introuvable</h1>
    <p role="alert" class="m-0 text-foreground-2">{{ son.error.value?.message }}</p>
  </div>

  <article v-else-if="son.data.value" class="flex flex-col gap-6" aria-labelledby="titre-son">
    <header class="flex flex-col gap-2">
      <p class="m-0 text-[13px] font-bold text-primary-text">Modifier le son</p>
      <h1 id="titre-son" class="m-0 text-4xl leading-10 font-extrabold tracking-[-0.035em]">
        {{ son.data.value.titre }}
      </h1>
      <p class="m-0 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <BadgeStatut :statut="son.data.value.statut" />
        <span>{{ LIBELLES_VISIBILITE[son.data.value.visibilite].libelle }}</span>
        <span class="tabular-nums">· {{ formaterDuree(son.data.value.dureeMs) }}</span>
        <span
          >· {{ son.data.value.versions.length }}
          {{ son.data.value.versions.length > 1 ? "versions" : "version" }}</span
        >
      </p>
    </header>

    <TabsRoot v-model="onglet" class="flex flex-col gap-6">
      <TabsList aria-label="Parties du son" class="flex gap-1.5">
        <TabsTrigger value="infos" :class="classeOnglet">Infos</TabsTrigger>
        <TabsTrigger value="versions" :class="classeOnglet">
          Versions ({{ son.data.value.versions.length }})
        </TabsTrigger>
        <TabsTrigger v-if="$slots.partages" value="partages" :class="classeOnglet">
          Partages
        </TabsTrigger>
      </TabsList>

      <TabsContent value="infos" class="flex flex-col gap-6">
        <ChampPochette :son="son.data.value" />
        <FormulaireInfosSon :key="son.data.value.id" :son="son.data.value" />

        <section
          aria-labelledby="titre-zone-suppression"
          class="flex flex-col gap-3 rounded-2xl border border-border p-4"
        >
          <h2 id="titre-zone-suppression" class="m-0 text-base font-extrabold">Supprimer le son</h2>
          <p class="m-0 text-sm text-foreground-2">
            Le son, ses versions, ses fichiers et sa pochette sont effacés. C’est définitif.
          </p>
          <div v-if="confirmation" class="flex flex-wrap gap-2">
            <Button variante="secondaire" type="button" @click="confirmation = false">
              Annuler
            </Button>
            <Button
              type="button"
              :disabled="supprimer.isPending.value"
              @click="supprimerSon(son.data.value.titre)"
            >
              Supprimer définitivement
            </Button>
          </div>
          <div v-else>
            <Button variante="secondaire" type="button" @click="confirmation = true">
              Supprimer le son
            </Button>
          </div>
          <p v-if="erreurSuppression" role="alert" class="m-0 text-sm text-primary-text">
            {{ erreurSuppression }}
          </p>
        </section>
      </TabsContent>

      <TabsContent value="versions">
        <GestionVersions :son="son.data.value" />
      </TabsContent>

      <TabsContent v-if="$slots.partages" value="partages">
        <slot
          name="partages"
          :son-id="son.data.value.id"
          :titre="son.data.value.titre"
          :pret="son.data.value.statut === 'pret'"
        />
      </TabsContent>
    </TabsRoot>
  </article>
</template>
