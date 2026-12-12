<script setup lang="ts">
import { computed, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";
import { formaterPosition } from "@/shared/lib/temps";
import { Button } from "@/shared/ui/button";
import ChampFormulaire from "@/shared/ui/ChampFormulaire.vue";
import Icone from "@/shared/ui/Icone.vue";
import { Input } from "@/shared/ui/input";
import Pochette from "@/shared/ui/Pochette.vue";

import { useGarderMesSons, useSondageDuVote } from "../api/requetes";
import { etatDuSon, libelleVersion, phraseRattachee, progression } from "../retour";

import LienArtiste from "./LienArtiste.vue";

import type { Depart, PartageOuvert, SonPartage, SuiviPartage } from "../types";

/**
 * Écran 16, « Invité qui revient » : la personne rouvre un lien déjà écouté.
 * Elle reprend là où elle s'était arrêtée, voit où elle en est sur chaque son
 * et peut garder ses écoutes en créant un compte avec son seul e-mail.
 */
const props = defineProps<{
  partage: PartageOuvert;
  suivi: SuiviPartage;
  /** Les sons du lien, dans l'ordre de l'artiste. */
  sons: readonly SonPartage[];
  titre: string;
  /** « Voir tout le projet » pour un projet, « Voir le son » pour un son seul. */
  libelleTout: string;
}>();
const emit = defineEmits<{ reprendre: [depart: Depart]; toutVoir: [] }>();

const sondage = useSondageDuVote(() => props.suivi.vote?.sondageId);
const garder = useGarderMesSons();

const suiviDe = computed(() => new Map(props.suivi.sons.map((s) => [s.sonId, s])));

/** Le son que « Reprendre » relance : le dernier écouté. */
const dernier = computed(() => {
  const son = props.sons.find(({ id }) => id === props.suivi.dernierSonId);
  const suivi = son === undefined ? undefined : suiviDe.value.get(son.id);
  const reprise = suivi?.reprise ?? null;
  return son === undefined || reprise === null ? undefined : { son, reprise };
});

/** Le libellé du vote, rattaché au son de l'option (version ou extrait). */
const vote = computed(() => {
  const optionId = props.suivi.vote?.optionId;
  const option = sondage.data.value?.options.find(({ id }) => id === optionId);
  if (option === undefined) return;
  const son = props.sons.find(
    ({ id, versions }) =>
      id === option.sonId || versions.some((version) => version.id === option.versionId),
  );
  return { libelle: option.libelle, sonId: son?.id };
});

function etat(son: SonPartage): string {
  return etatDuSon(
    son,
    suiviDe.value.get(son.id),
    vote.value?.sonId === son.id ? vote.value.libelle : undefined,
  );
}

const rattache = computed(() => phraseRattachee(props.suivi));

const salutation = computed(() =>
  props.suivi.prenom === null || props.suivi.anonyme === true
    ? "Bon retour"
    : `Bon retour, ${props.suivi.prenom}`,
);

const plusTard = ref(false);
const email = ref("");
const prenom = ref("");
const erreurs = ref<Record<string, string>>({});
const erreur = ref<string>();
const envoyeA = ref<string>();

async function garderMesSons(): Promise<void> {
  const inviteId = props.suivi.inviteId;
  if (inviteId === null) return;
  erreur.value = undefined;
  erreurs.value = {};
  try {
    const adresse = email.value.trim();
    await garder.mutateAsync({
      email: adresse,
      prenom: props.suivi.prenom ?? prenom.value.trim(),
      inviteId,
    });
    envoyeA.value = adresse;
  } catch (probleme) {
    if (probleme instanceof ProblemeApi && Object.keys(probleme.champs).length > 0) {
      erreurs.value = { ...probleme.champs };
    } else {
      erreur.value = probleme instanceof Error ? probleme.message : "La création a échoué.";
    }
  }
}

const expiration = computed(() =>
  props.partage.expireLe === null
    ? "sans date d’expiration"
    : `expire le ${new Date(props.partage.expireLe).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
      })}`,
);
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-col gap-1.5">
      <h1 class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
        {{ salutation }}
      </h1>
      <p class="m-0 text-[15px] leading-[22px] text-foreground-2">
        Tu reprends « {{ titre }} », partagé par <LienArtiste :artiste="partage.artiste" />.
        {{
          suivi.inviteId === null
            ? "Tes écoutes sont gardées sur ton compte."
            : "Tes écoutes sont gardées sur cet appareil."
        }}
      </p>
    </header>

    <section
      v-if="dernier !== undefined"
      aria-labelledby="titre-reprendre"
      class="flex items-center gap-3.5 rounded-[22px] border border-border bg-card p-3.5"
    >
      <Pochette
        :graine="dernier.son.id"
        :url="dernier.son.pochetteUrl"
        class="size-16 shrink-0 rounded-xl"
      />
      <div class="flex min-w-0 flex-auto flex-col gap-0.5">
        <p
          id="titre-reprendre"
          class="m-0 text-xs font-extrabold tracking-[0.07em] text-primary-text uppercase"
        >
          Reprendre
        </p>
        <p class="m-0 truncate text-[17px] leading-[22px] font-extrabold">
          {{ dernier.son.titre }}
        </p>
        <p class="m-0 text-[13px] leading-[18px] text-muted-foreground tabular-nums">
          {{ libelleVersion(dernier.son, dernier.reprise.versionId) }} · arrêtée à
          {{ formaterPosition(dernier.reprise.positionMs) }} sur
          {{ formaterPosition(dernier.son.dureeMs) }}
        </p>
        <div class="mt-1.5 h-1 rounded-full bg-muted-2" aria-hidden="true">
          <div
            class="h-full rounded-full bg-foreground"
            :style="{ width: progression(dernier.reprise.positionMs, dernier.son.dureeMs) }"
          />
        </div>
      </div>
      <button
        type="button"
        class="flex size-12 shrink-0 items-center justify-center rounded-full bg-foreground text-background"
        @click="emit('reprendre', { sonId: dernier.son.id, reprise: dernier.reprise })"
      >
        <Icone nom="lecture" :taille="20" />
        <span class="sr-only">Reprendre {{ dernier.son.titre }}</span>
      </button>
    </section>

    <section
      v-if="suivi.inviteId !== null && !plusTard"
      aria-labelledby="titre-garder"
      class="flex flex-col gap-3 rounded-[22px] border border-primary/40 bg-primary-soft p-5"
    >
      <h2 id="titre-garder" class="m-0 text-xl font-extrabold tracking-[-0.025em]">
        Garde tes sons
      </h2>
      <p v-if="envoyeA !== undefined" role="status" class="m-0 text-sm text-foreground-2">
        C’est noté. Un lien de connexion part à {{ envoyeA }} : ouvre-le pour retrouver tes sons sur
        n’importe quel appareil.
      </p>
      <form v-else class="flex flex-col gap-3" novalidate @submit.prevent="garderMesSons">
        <p class="m-0 text-sm leading-5 text-foreground-2">
          Crée ton compte avec ton seul e-mail. {{ rattache }}
        </p>
        <ChampFormulaire
          v-if="suivi.prenom === null"
          id="garder-prenom"
          etiquette="Ton prénom"
          :erreur="erreurs.prenom"
        >
          <template #default="{ attributs }">
            <Input v-bind="attributs" v-model="prenom" autocomplete="given-name" maxlength="50" />
          </template>
        </ChampFormulaire>
        <ChampFormulaire
          id="garder-email"
          etiquette="Ton e-mail"
          aide="Pas de mot de passe à choisir maintenant : on t’envoie un lien."
          :erreur="erreurs.email"
        >
          <template #default="{ attributs }">
            <Input v-bind="attributs" v-model="email" type="email" autocomplete="email" />
          </template>
        </ChampFormulaire>
        <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
        <div class="flex gap-2">
          <Button variante="secondaire" type="button" @click="plusTard = true">Plus tard</Button>
          <Button type="submit" class="flex-auto" :disabled="garder.isPending.value">
            Garder mes sons
          </Button>
        </div>
      </form>
    </section>

    <section aria-labelledby="titre-tes-ecoutes" class="flex flex-col gap-2.5">
      <h2 id="titre-tes-ecoutes" class="m-0 text-xl font-extrabold tracking-[-0.025em]">
        Tes écoutes
      </h2>
      <ul class="m-0 flex list-none flex-col rounded-[22px] border border-border bg-card p-1.5">
        <li v-for="son in sons" :key="son.id" class="flex items-center gap-3 rounded-2xl p-2.5">
          <Pochette :graine="son.id" :url="son.pochetteUrl" class="size-11 shrink-0 rounded-lg" />
          <span class="flex min-w-0 flex-auto flex-col">
            <span class="text-[15px] leading-5 font-bold">{{ son.titre }}</span>
            <span
              class="text-[13px] leading-[18px] tabular-nums"
              :class="
                suiviDe.get(son.id)?.ecouteComplete ? 'text-success-text' : 'text-muted-foreground'
              "
            >
              {{ etat(son) }}
            </span>
          </span>
          <svg
            v-if="suiviDe.get(son.id)?.ecouteComplete"
            class="shrink-0 text-success-text"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </li>
      </ul>
      <p
        v-if="vote !== undefined && vote.sonId === undefined"
        class="m-0 text-sm text-foreground-2"
      >
        Ton vote : {{ vote.libelle }}
      </p>
      <div>
        <Button variante="secondaire" type="button" @click="emit('toutVoir')">
          {{ libelleTout }}
        </Button>
      </div>
    </section>

    <footer class="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
      <Icone nom="cadenas" :taille="13" />
      Lien de partage de {{ partage.artiste.nomScene }} · {{ expiration }} ·
      {{ suivi.inviteId === null ? "ton compte" : "sans compte" }}
    </footer>
  </div>
</template>
