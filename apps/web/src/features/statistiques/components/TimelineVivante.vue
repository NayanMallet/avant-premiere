<script setup lang="ts">
import { computed } from "vue";

import { formaterPosition } from "@/shared/lib/temps";

import { couleurChaleur, lecturesParBarre, maxSur, partAu, parties, pourcentage } from "../format";

import type { Marqueur } from "../format";

/**
 * Écran 3 : la forme d'onde colorée selon les réécoutes, les commentaires
 * posés à leur instant, les sections du son et la rétention (qui écoute
 * encore). Le dessin est décoratif ; les mêmes données sont lisibles dans le
 * tableau qui suit, pour le clavier et les lecteurs d'écran.
 */
const props = withDefaults(
  defineProps<{
    titre: string;
    dureeMs: number;
    sections: readonly { readonly libelle: string; readonly debutMs: number }[];
    lectures: readonly number[];
    pasMs: number;
    retention: readonly { readonly positionMs: number; readonly part: number }[];
    pic?: { readonly debutMs: number; readonly finMs: number } | null;
    /** Hauteurs (en %) tirées de la forme d'onde ; null : hauteurs tirées des lectures. */
    hauteurs?: readonly number[] | null;
    marqueurs?: readonly Marqueur[];
    /** Le commentaire survolé ou parcouru au clavier dans la liste : sa pastille s'allume. */
    actif?: string | undefined;
    /** « (toutes versions) » ou « (Mix 2) » : ce que montre le tableau. */
    portee?: string;
    /** Le taux d'écoute complète, affiché au bout de la courbe. */
    jusquauBout?: number | null;
  }>(),
  {
    pic: null,
    hauteurs: null,
    marqueurs: () => [],
    actif: undefined,
    portee: "",
    jusquauBout: null,
  },
);

const BARRES = 120;

const lecturesBarres = computed(() =>
  lecturesParBarre(props.lectures, props.pasMs, props.dureeMs, BARRES),
);
const maxLectures = computed(() => Math.max(1, ...lecturesBarres.value));
const barres = computed(() =>
  lecturesBarres.value.map((valeur, index) => ({
    hauteur: props.hauteurs?.[index] ?? 20 + (valeur / maxLectures.value) * 80,
    couleur: couleurChaleur(valeur / maxLectures.value),
  })),
);

const gauche = (positionMs: number) =>
  `${String(Math.min(100, Math.max(0, (positionMs / Math.max(1, props.dureeMs)) * 100)))}%`;

const zonePic = computed(() => {
  const pic = props.pic;
  if (pic === null || props.dureeMs === 0) return;
  return {
    left: gauche(pic.debutMs),
    width: `${String(((pic.finMs - pic.debutMs) / props.dureeMs) * 100)}%`,
    centre: gauche((pic.debutMs + pic.finMs) / 2),
  };
});

/** La rétention en aire sous la courbe (repère 1000 × 100). */
const courbe = computed(() => {
  if (props.retention.length === 0 || props.dureeMs === 0) return { ligne: "", aire: "" };
  const points = props.retention.map((point) => ({
    x: (point.positionMs / props.dureeMs) * 1000,
    y: 100 - point.part * 100,
  }));
  const derniere = points.at(-1);
  if (derniere !== undefined && derniere.x < 1000) points.push({ x: 1000, y: derniere.y });
  const ligne = points
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  return { ligne, aire: `${ligne} L1000,100 L0,100 Z` };
});
/** L'étiquette se pose à la hauteur de l'écoute complète, sans sortir du cadre par le bas. */
const hauteurEtiquette = computed(() => Math.max(18, (props.jusquauBout ?? 0) * 100));

const lignes = computed(() =>
  parties(props.sections, props.dureeMs).map((partie) => ({
    ...partie,
    encore: partAu(props.retention, partie.debutMs),
    reecoutes: maxSur(props.lectures, props.pasMs, partie),
    commentaires: props.marqueurs.filter(
      (m) => m.positionMs >= partie.debutMs && m.positionMs < partie.finMs,
    ).length,
  })),
);
const reperes = computed(() =>
  Array.from({ length: Math.floor(props.dureeMs / 30_000) + 1 }, (_, i) => i * 30_000),
);
const GRADUATIONS = [100, 75, 50, 25, 0] as const;
</script>

<template>
  <div class="flex flex-col gap-4">
    <div class="relative pl-12" aria-hidden="true">
      <div class="relative h-10">
        <span
          v-if="zonePic"
          class="absolute top-0 -translate-x-1/2 text-[11px] leading-3 font-extrabold text-primary-text"
          :style="{ left: zonePic.centre }"
        >
          Pic
        </span>
        <span
          v-for="(marqueur, index) in marqueurs"
          :key="marqueur.id"
          class="absolute top-3.5 -ml-3 flex size-6 items-center justify-center rounded-full text-[11px] font-extrabold transition-transform"
          :class="marqueur.id === actif ? 'z-20 scale-125 ring-2 ring-foreground' : ''"
          :style="{
            left: gauche(marqueur.positionMs),
            zIndex: marqueur.id === actif ? undefined : index + 1,
            background: marqueur.fond,
            color: marqueur.texte,
          }"
        >
          {{ marqueur.initiale }}
        </span>
      </div>

      <div class="relative">
        <div
          v-if="zonePic"
          class="absolute inset-y-0 z-0 border-x border-dashed border-primary/50 bg-primary-soft"
          :style="{ left: zonePic.left, width: zonePic.width }"
        />
        <div class="relative flex h-[120px] items-center gap-[2px]">
          <span
            v-for="(barre, index) in barres"
            :key="index"
            class="min-w-0 flex-1 rounded-[2px]"
            :style="{ height: `${String(barre.hauteur)}%`, background: barre.couleur }"
          />
        </div>
        <div class="relative h-[26px] border-b border-border">
          <span
            v-for="section in sections"
            :key="section.debutMs"
            class="absolute top-1.5 border-l border-input pl-1.5 text-xs leading-[14px] font-semibold whitespace-nowrap text-muted-foreground"
            :style="{ left: gauche(section.debutMs) }"
          >
            {{ section.libelle }}
          </span>
        </div>
        <div class="relative mt-2.5 h-[140px]">
          <template v-for="graduation in GRADUATIONS" :key="graduation">
            <span
              class="absolute inset-x-0 border-t border-input"
              :class="graduation === 0 ? 'border-solid' : 'border-dashed'"
              :style="{ top: `${String(100 - graduation)}%` }"
            />
            <span
              class="absolute -left-12 w-10 -translate-y-1/2 text-right text-xs leading-4 text-muted-foreground tabular-nums"
              :style="{ top: `${String(100 - graduation)}%` }"
            >
              {{ graduation }} %
            </span>
          </template>
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" class="absolute inset-0 size-full">
            <defs>
              <linearGradient id="aire-retention" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--chaleur-1)" stop-opacity="0.35" />
                <stop offset="100%" stop-color="var(--chaleur-1)" stop-opacity="0.04" />
              </linearGradient>
            </defs>
            <path :d="courbe.aire" fill="url(#aire-retention)" />
            <path
              :d="courbe.ligne"
              fill="none"
              stroke="var(--chaleur-1)"
              stroke-width="2.5"
              vector-effect="non-scaling-stroke"
            />
          </svg>
          <span
            v-if="jusquauBout !== null && retention.length > 0"
            class="absolute right-0 -translate-y-[130%] rounded-md border border-border bg-background px-2 py-0.5 text-xs font-extrabold whitespace-nowrap"
            :style="{ top: `${String(100 - hauteurEtiquette)}%` }"
          >
            {{ pourcentage(jusquauBout) }} jusqu’au bout
          </span>
        </div>
      </div>

      <div class="relative mt-1.5 h-5 text-xs text-muted-foreground tabular-nums">
        <span
          v-for="(repere, index) in reperes"
          :key="repere"
          class="absolute"
          :class="index === 0 ? '' : '-translate-x-1/2'"
          :style="{ left: gauche(repere) }"
        >
          {{ formaterPosition(repere) }}
        </span>
      </div>
    </div>

    <details class="group">
      <summary
        class="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-bold"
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
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M9 10v10" />
        </svg>
        Voir les données en tableau {{ portee }}
      </summary>
      <table class="mt-2 w-full border-collapse text-sm">
        <caption class="sr-only">
          Données par partie du son
          {{
            titre
          }}
        </caption>
        <thead>
          <tr class="text-left text-xs text-muted-foreground uppercase">
            <th scope="col" class="p-2">Partie</th>
            <th scope="col" class="p-2">Début</th>
            <th scope="col" class="p-2 text-right">Encore à l’écoute</th>
            <th scope="col" class="p-2 text-right">Lectures (max.)</th>
            <th scope="col" class="p-2 text-right">Commentaires</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ligne in lignes" :key="ligne.debutMs" class="border-t border-border">
            <th scope="row" class="p-2 text-left">{{ ligne.libelle }}</th>
            <td class="p-2 tabular-nums">{{ formaterPosition(ligne.debutMs) }}</td>
            <td class="p-2 text-right tabular-nums">{{ pourcentage(ligne.encore) }}</td>
            <td class="p-2 text-right tabular-nums">{{ ligne.reecoutes }}</td>
            <td class="p-2 text-right tabular-nums">{{ ligne.commentaires }}</td>
          </tr>
        </tbody>
      </table>
    </details>
  </div>
</template>
