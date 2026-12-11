<script setup lang="ts">
import { computed, nextTick, ref } from "vue";

import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import BandeauIdentite from "./BandeauIdentite.vue";
import LecteurEcoute from "./LecteurEcoute.vue";
import LienArtiste from "./LienArtiste.vue";

import type {
  CibleProjet,
  CibleSon,
  Depart,
  PartageOuvert,
  PorteeAvis,
  SonPartage,
} from "../types";

/**
 * Écran 5 : un projet partagé. Le proche voit les sons dans l'ordre de
 * l'artiste, en choisit un ou les écoute tous à la suite ; le lecteur et les
 * avis de l'écran 1 s'ouvrent pour le son choisi.
 */
const props = defineProps<{
  jeton: string;
  partage: PartageOuvert;
  projet: CibleProjet;
  /** « Reprendre » (écran 16) : le son à relancer, là où son écoute s'est arrêtée. */
  depart?: Depart | undefined;
}>();
const emit = defineEmits<{ indisponible: [slug: string] }>();
defineSlots<{ avis?: (portee: PorteeAvis) => unknown }>();

const TYPES = { ep: "EP", album: "Album" } as const;

const indexDepart = props.projet.sons.findIndex(({ id }) => id === props.depart?.sonId);
const courant = ref<number | undefined>(indexDepart === -1 ? undefined : indexDepart);
/** La reprise ne vaut que pour le premier son relancé, pas pour ceux qu'on choisit ensuite. */
const reprise = ref(props.depart?.reprise ?? undefined);
/** « Tout écouter dans l'ordre » : à la fin d'un son, le suivant démarre. */
const enchainer = ref(false);

const dureeTotale = computed(() =>
  props.projet.sons.reduce((total, son) => total + son.dureeMs, 0),
);
const minutes = computed(() => Math.max(1, Math.round(dureeTotale.value / 60_000)));

/** Le lecteur de l'écran 1 attend une cible « son » : celle du son choisi. */
const sonCourant = computed<CibleSon | undefined>(() => {
  const son = courant.value === undefined ? undefined : props.projet.sons[courant.value];
  return son === undefined ? undefined : ({ ...son, type: "son" } as unknown as CibleSon);
});

function ecouter(index: number, suite = false): void {
  reprise.value = undefined;
  enchainer.value = suite;
  courant.value = index;
  const son = props.projet.sons[index];
  if (son !== undefined) annoncer(`Lecture de ${son.titre}.`);
}

function toutEcouter(): void {
  ecouter(0, true);
}

function suivant(): void {
  if (!enchainer.value || courant.value === undefined) return;
  if (courant.value + 1 < props.projet.sons.length) ecouter(courant.value + 1, true);
  else {
    enchainer.value = false;
    annoncer("Fin du projet.");
  }
}

function nombreCommentaires(nombre: number | null): string {
  if (nombre === null) return "";
  if (nombre === 0) return " · aucun commentaire";
  return ` · ${String(nombre)} ${nombre > 1 ? "commentaires" : "commentaire"}`;
}

function meta(son: SonPartage): string {
  const versions = son.versions.length > 1 ? ` · ${String(son.versions.length)} versions` : "";
  return `${formaterPosition(son.dureeMs)}${versions}${nombreCommentaires(son.commentaires)}`;
}

/** La carte du sondage (écran 5) : on vote sous le lecteur, une fois un son lancé. */
// `?? null` : un ancien cache sans le champ (avant l'écart M7f) ne casse pas l'écran.
const sondage = computed(() => props.partage.sondage ?? null);
const suivi = computed(() => props.partage.suivi ?? null);
const etatSondage = computed(() => {
  const resume = sondage.value;
  if (resume === null) return "";
  if (resume.statut === "clos") return "Sondage · clos";
  if (resume.clotureLe === null) return "Sondage · ouvert";
  const date = new Date(resume.clotureLe).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
  return `Sondage · ouvert jusqu’au ${date}`;
});

async function allerAuSondage(): Promise<void> {
  if (courant.value === undefined) ecouter(0);
  await nextTick();
  // Le sondage s'affiche sous le lecteur, une fois l'identité de l'invité prête.
  for (let essai = 0; essai < 20; essai += 1) {
    const cible = document.getElementById("titre-sondage");
    if (cible !== null) {
      cible.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    await new Promise((resoudre) => setTimeout(resoudre, 100));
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
  <!-- Place pour le mini-lecteur flottant, qui ne doit masquer ni la liste ni le pied de page. -->
  <div class="flex flex-col gap-6" :class="sonCourant === undefined ? '' : 'pb-20'">
    <BandeauIdentite
      v-if="suivi !== null && suivi.anonyme !== null"
      :jeton="jeton"
      :suivi="suivi"
      :anonymat-autorise="partage.anonymatAutorise"
    />
    <header class="flex items-end gap-4">
      <Pochette
        :graine="projet.id"
        :url="projet.pochetteUrl"
        class="size-[104px] shrink-0 rounded-2xl"
      />
      <div class="min-w-0">
        <p class="m-0 text-xs font-extrabold tracking-[0.07em] text-primary-text uppercase">
          Projet partagé · {{ TYPES[projet.typeProjet] }}
        </p>
        <h1 class="mt-1 mb-0.5 text-[28px] leading-8 font-extrabold tracking-[-0.035em]">
          {{ projet.titre }}
        </h1>
        <p class="m-0 text-sm text-muted-foreground">
          <LienArtiste :artiste="partage.artiste" /> · {{ projet.sons.length }}
          {{ projet.sons.length > 1 ? "inédits" : "inédit" }} · {{ minutes }} min
        </p>
      </div>
    </header>

    <button
      type="button"
      class="flex min-h-12 items-center justify-center gap-2 rounded-3xl bg-primary text-[15px] font-extrabold text-primary-foreground"
      @click="toutEcouter"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path
          d="M8.5 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L10 4.74a1 1 0 0 0-1.5.86z"
        />
      </svg>
      Tout écouter dans l’ordre
    </button>

    <LecteurEcoute
      v-if="sonCourant !== undefined"
      :key="sonCourant.id"
      :jeton="jeton"
      :partage="partage"
      :son="sonCourant"
      :reprise="reprise"
      niveau-titre="h2"
      demarrer
      mini-lecteur
      :pied-de-page="false"
      @indisponible="emit('indisponible', $event)"
      @termine="suivant"
    >
      <template #avis="portee">
        <slot name="avis" v-bind="{ ...portee, jeton, partage, son: sonCourant }" />
      </template>
    </LecteurEcoute>

    <section aria-labelledby="titre-sons-projet" class="flex flex-col gap-1.5">
      <h2 id="titre-sons-projet" class="m-0 text-xl font-extrabold tracking-[-0.025em]">
        {{ projet.sons.length }}
        {{ projet.sons.length > 1 ? "sons à découvrir" : "son à découvrir" }}
      </h2>
      <ol class="m-0 flex list-none flex-col gap-0.5 p-0">
        <li v-for="(son, index) in projet.sons" :key="son.id">
          <button
            type="button"
            :aria-current="index === courant ? 'true' : undefined"
            class="flex min-h-[60px] w-full items-center gap-3 rounded-[14px] px-2 py-1.5 text-left hover:bg-muted aria-[current]:bg-muted"
            @click="ecouter(index)"
          >
            <span
              class="w-5 shrink-0 text-center text-sm font-bold text-muted-foreground tabular-nums"
            >
              {{ index + 1 }}
            </span>
            <Pochette :graine="son.id" :url="son.pochetteUrl" class="size-11 shrink-0 rounded-lg" />
            <span class="flex min-w-0 flex-auto flex-col">
              <span
                class="text-[15px] leading-5 font-bold"
                :class="index === courant ? 'text-primary-text' : 'text-foreground'"
              >
                <span class="sr-only">Écouter</span> {{ son.titre }}
              </span>
              <span class="text-[13px] leading-[18px] text-muted-foreground tabular-nums">
                {{ meta(son) }}
              </span>
            </span>
          </button>
        </li>
      </ol>
    </section>

    <button
      v-if="sondage !== null"
      type="button"
      class="flex items-center gap-3.5 rounded-[18px] border border-border bg-card p-4 text-left hover:bg-muted"
      @click="allerAuSondage()"
    >
      <span
        class="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-text"
        aria-hidden="true"
      >
        <Icone nom="sondages" />
      </span>
      <span class="flex min-w-0 flex-auto flex-col gap-0.5">
        <span class="text-xs font-extrabold tracking-[0.07em] text-primary-text uppercase">
          {{ etatSondage }}
        </span>
        <span class="text-[15px] leading-5 font-bold">{{ sondage.question }}</span>
      </span>
      <Icone nom="suivant" class="shrink-0 text-muted-foreground" />
    </button>

    <footer class="text-center text-xs text-muted-foreground">
      Lien de partage de {{ partage.artiste.nomScene }} · {{ expiration }} · sans compte
    </footer>
  </div>
</template>
