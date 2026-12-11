<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { useFormeOnde } from "@/shared/api/forme-onde";
import { useLecteurStudio } from "@/shared/lecture/studio";
import { barresDepuisFormeOnde } from "@/shared/lib/forme-onde";
import { formaterPosition } from "@/shared/lib/temps";
import Pochette from "@/shared/ui/Pochette.vue";

import {
  useCommentairesDuSon,
  useComparaison,
  useLiensActifs,
  useProjetsDuSon,
  useSonStatistiques,
  useStatistiquesSon,
} from "../api/requetes";
import { nomAuteur, pastille, pourcentage } from "../format";

import CommentairesStats from "./CommentairesStats.vue";
import ComparaisonVersions from "./ComparaisonVersions.vue";
import TimelineVivante from "./TimelineVivante.vue";

import type { Marqueur } from "../format";

/** Écran 3 : les statistiques d'un son, toutes versions ou une seule. */
const props = defineProps<{ sonId: string }>();

const BARRES = 120;

const versionId = ref("");
const son = useSonStatistiques(() => props.sonId);
const stats = useStatistiquesSon(() => props.sonId, versionId);
const comparaison = useComparaison(() => props.sonId);
const commentaires = useCommentairesDuSon(() => props.sonId);
const projets = useProjetsDuSon(() => props.sonId);
const liens = useLiensActifs(() => props.sonId);
const formeOnde = useFormeOnde(
  () => versionId.value || (son.data.value?.versionPrincipaleId ?? ""),
);

/** Q7 : la ligne 75 ne rend pas les réécoutes ; on additionne celles de chaque version (76). */
const reecoutes = computed(() => {
  const versions = comparaison.data.value?.versions ?? [];
  const choisies =
    versionId.value === ""
      ? versions
      : versions.filter((version) => version.versionId === versionId.value);
  return choisies.reduce((total, version) => total + version.reecoutes, 0);
});
const pic = computed(() => stats.data.value?.pic ?? null);
const maxLectures = computed(() =>
  Math.max(0, ...(stats.data.value?.lecturesParPassage.valeurs ?? [])),
);

const libelleVersion = computed(
  () => son.data.value?.versions.find(({ id }) => id === versionId.value)?.libelle,
);
const portee = computed(() => libelleVersion.value ?? "toutes versions");

const hauteurs = computed(() => {
  const forme = formeOnde.data.value;
  return forme ? barresDepuisFormeOnde(forme, BARRES) : null;
});

/** Les commentaires de la version affichée, posés sur la timeline. */
const visibles = computed(() =>
  (commentaires.data.value?.elements ?? []).filter(
    (commentaire) => versionId.value === "" || commentaire.versionId === versionId.value,
  ),
);
const marqueurs = computed<Marqueur[]>(() =>
  visibles.value.map((commentaire) => {
    const nom = nomAuteur(commentaire.auteur);
    const { fond, texte } = pastille(nom);
    return {
      id: commentaire.id,
      initiale: commentaire.auteur.anonyme ? "?" : nom.charAt(0).toUpperCase(),
      positionMs: commentaire.positionMs,
      fond,
      texte,
    };
  }),
);
const survole = ref<string>();

const projet = computed(() => projets.data.value?.elements[0]);

const lecteur = useLecteurStudio();

/** Le son dans le lecteur du studio, à la version voulue (affichée, sinon principale). */
function ecouter(version: string, extrait: { depuisMs?: number; jusquaMs?: number } = {}): void {
  const detail = son.data.value;
  if (detail === undefined) return;
  const inedit = detail.visibilite === "publique" ? "public" : "inédit";
  lecteur.jouer(
    {
      sonId: detail.id,
      titre: detail.titre,
      sousTitre: [detail.artiste.nomScene, projet.value?.titre, inedit]
        .filter((partie) => partie !== undefined)
        .join(" · "),
      pochetteUrl: detail.pochetteUrl ?? null,
      dureeMs: detail.dureeMs ?? 0,
      versions: detail.versions,
      versionId: version || detail.versionPrincipaleId,
      lien: projet.value
        ? { vers: `/projets/${projet.value.id}`, libelle: "Voir le projet" }
        : { vers: `/sons/${detail.id}`, libelle: "Voir le son" },
    },
    extrait,
  );
}

function ecouterPic(): void {
  const passage = pic.value;
  if (passage !== null)
    ecouter(versionId.value, { depuisMs: passage.debutMs, jusquaMs: passage.finMs });
}
const nombreLiens = computed(() => liens.data.value?.pagination.total);
</script>

<template>
  <p v-if="son.isPending.value" role="status" class="m-0 text-foreground-2">
    Chargement des statistiques…
  </p>
  <p v-else-if="son.isError.value" role="alert" class="m-0 text-primary-text">
    {{ son.error.value?.message }}
  </p>
  <div v-else-if="son.data.value" class="flex flex-col gap-5">
    <RouterLink
      :to="projet ? `/projets/${projet.id}` : '/sons'"
      class="inline-flex min-h-8 items-center gap-1.5 self-start text-[15px] font-semibold text-foreground-2 no-underline hover:text-foreground"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
      {{ projet?.titre ?? "Sons" }}
    </RouterLink>

    <header class="flex flex-wrap items-center justify-between gap-5">
      <div class="flex min-w-0 items-center gap-5">
        <Pochette
          :graine="son.data.value.id"
          :url="son.data.value.pochetteUrl"
          class="size-[88px] shrink-0 rounded-2xl"
        />
        <div class="min-w-0">
          <p class="m-0 text-xs font-extrabold tracking-[0.07em] text-primary-text uppercase">
            Statistiques du son
          </p>
          <h1 class="m-0 text-[34px] leading-10 font-extrabold tracking-[-0.035em]">
            {{ son.data.value.titre }}
          </h1>
          <p class="m-0 text-[15px] text-foreground-2">
            {{ formaterPosition(son.data.value.dureeMs ?? 0) }} ·
            {{ son.data.value.versions.length }}
            {{ son.data.value.versions.length > 1 ? "versions" : "version" }}
            <template v-if="nombreLiens !== undefined">
              · {{ nombreLiens }} {{ nombreLiens > 1 ? "liens actifs" : "lien actif" }}
            </template>
          </p>
        </div>
      </div>
      <dl v-if="stats.data.value" class="m-0 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div class="min-w-[104px] rounded-[14px] border border-border bg-card px-3.5 py-2.5">
          <dt class="text-xs font-semibold text-muted-foreground">Écoutes</dt>
          <dd class="m-0 text-2xl font-extrabold tabular-nums">{{ stats.data.value.ecoutes }}</dd>
        </div>
        <div class="min-w-[104px] rounded-[14px] border border-border bg-card px-3.5 py-2.5">
          <dt class="text-xs font-semibold text-muted-foreground">Proches</dt>
          <dd class="m-0 text-2xl font-extrabold tabular-nums">
            {{ stats.data.value.auditeurs }}
          </dd>
          <dd
            v-if="stats.data.value.auditeursAnonymes > 0"
            class="m-0 text-xs text-muted-foreground"
          >
            dont {{ stats.data.value.auditeursAnonymes }} en anonyme
          </dd>
        </div>
        <div class="min-w-[104px] rounded-[14px] border border-border bg-card px-3.5 py-2.5">
          <dt class="text-xs font-semibold text-muted-foreground">Écoute complète</dt>
          <dd class="m-0 text-2xl font-extrabold tabular-nums">
            {{ pourcentage(stats.data.value.tauxEcouteComplete) }}
          </dd>
        </div>
        <div class="min-w-[104px] rounded-[14px] border border-border bg-card px-3.5 py-2.5">
          <dt class="text-xs font-semibold text-muted-foreground">
            <abbr title="Nombre de fois qu’un passage a été rejoué">Réécoutes</abbr>
          </dt>
          <dd class="m-0 text-2xl font-extrabold tabular-nums">{{ reecoutes }}</dd>
        </div>
      </dl>
    </header>

    <p
      v-if="stats.data.value && !stats.data.value.assezDeDonnees"
      class="m-0 rounded-2xl bg-primary-soft p-4 text-sm"
    >
      <strong>Pas encore assez d’écoutes pour conclure.</strong>
      {{ stats.data.value.auditeurs }}
      {{ stats.data.value.auditeurs > 1 ? "proches ont" : "proche a" }} écouté ce son. Attends
      l’avis d’au moins 5 proches avant de comparer les versions ou de décider.
    </p>

    <section
      aria-labelledby="titre-timeline"
      class="flex flex-col gap-3 rounded-[22px] border border-border bg-card p-5"
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex min-w-0 flex-col gap-2">
          <div class="flex flex-wrap items-center gap-3">
            <h2 id="titre-timeline" class="m-0 text-xl font-extrabold tracking-[-0.025em]">
              Timeline vivante
            </h2>
            <label class="flex items-center gap-2 text-sm font-semibold text-foreground-2">
              Afficher
              <span class="relative">
                <select
                  v-model="versionId"
                  class="h-11 appearance-none rounded-[22px] border border-input bg-muted pr-10 pl-4 text-sm font-bold text-foreground"
                >
                  <option value="">Toutes les versions</option>
                  <option
                    v-for="version in son.data.value.versions"
                    :key="version.id"
                    :value="version.id"
                  >
                    {{ version.libelle }}
                  </option>
                </select>
                <svg
                  class="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </span>
            </label>
          </div>
          <p class="m-0 max-w-[740px] text-sm text-foreground-2">
            L’onde est colorée selon les réécoutes ; la courbe dessous montre qui écoute encore.
            Survole un commentaire pour voir son instant.
          </p>
          <div
            class="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-foreground-2"
            aria-hidden="true"
          >
            <span class="inline-flex items-center gap-2">
              Réécoutes <span class="tabular-nums">1</span>
              <span
                class="h-1.5 w-16 rounded-full"
                style="
                  background: linear-gradient(
                    90deg,
                    var(--chaleur-0),
                    var(--chaleur-1),
                    var(--chaleur-2)
                  );
                "
              />
              <span class="tabular-nums">{{ Math.max(1, maxLectures) }}</span>
            </span>
            <span class="inline-flex items-center gap-2">
              <span class="h-[3px] w-[18px] rounded-sm bg-chaleur-1" />
              Rétention (% encore à l’écoute)
            </span>
            <span v-if="pic" class="inline-flex items-center gap-2">
              <span
                class="h-3 w-3.5 rounded-[3px] border border-dashed border-primary/50 bg-primary-soft"
              />
              Passage le plus réécouté
            </span>
          </div>
        </div>
        <div
          v-if="pic"
          class="flex items-center gap-3.5 rounded-2xl border border-primary/40 bg-primary-soft py-3 pr-4 pl-4"
        >
          <div>
            <p class="m-0 text-xs font-extrabold tracking-[0.06em] text-primary-text uppercase">
              Pic {{ libelleVersion ?? "toutes versions" }}
            </p>
            <p class="m-0 mt-0.5 text-xl leading-[26px] font-extrabold tabular-nums">
              <span class="sr-only">Passage le plus réécouté : </span>
              {{ formaterPosition(pic.debutMs) }} – {{ formaterPosition(pic.finMs) }}
              <span class="text-[15px] font-semibold text-foreground-2">
                · {{ pic.lectures }} lectures
              </span>
            </p>
          </div>
          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-1.5 rounded-[22px] bg-primary px-4 text-sm font-extrabold text-primary-foreground"
            :aria-label="`Écouter le pic, de ${formaterPosition(pic.debutMs)} à ${formaterPosition(pic.finMs)}`"
            @click="ecouterPic"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path
                d="M8.5 5.6v12.8a1 1 0 0 0 1.5.86l10.2-6.4a1 1 0 0 0 0-1.72L10 4.74a1 1 0 0 0-1.5.86z"
              />
            </svg>
            Écouter
          </button>
        </div>
      </div>

      <p v-if="stats.isPending.value" role="status" class="m-0 text-sm text-muted-foreground">
        Chargement de la timeline…
      </p>
      <TimelineVivante
        v-else-if="stats.data.value"
        :titre="son.data.value.titre"
        :duree-ms="son.data.value.dureeMs ?? 0"
        :sections="son.data.value.sections ?? []"
        :lectures="stats.data.value.lecturesParPassage.valeurs"
        :pas-ms="stats.data.value.lecturesParPassage.pasMs"
        :retention="stats.data.value.retention"
        :pic="pic"
        :hauteurs="hauteurs"
        :marqueurs="marqueurs"
        :actif="survole"
        :portee="`(${portee})`"
        :jusquau-bout="stats.data.value.tauxEcouteComplete"
      />
    </section>

    <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <CommentairesStats
        :commentaires="visibles"
        :versions="son.data.value.versions"
        :chargement="commentaires.isPending.value"
        @survol="survole = $event"
      />
      <ComparaisonVersions :son-id="sonId" @ecouter="ecouter($event)" />
    </div>
  </div>
</template>
