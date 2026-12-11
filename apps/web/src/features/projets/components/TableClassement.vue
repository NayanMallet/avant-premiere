<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { ProblemeApi } from "@/shared/api/probleme";
import { useEcouterDansLeStudio } from "@/shared/lecture/ecouter";
import { formaterPosition } from "@/shared/lib/temps";
import { annoncer } from "@/shared/ui/annonce";
import Icone from "@/shared/ui/Icone.vue";
import Pochette from "@/shared/ui/Pochette.vue";

import { useClassement, useRemplacerSons } from "../api/requetes";
import { DECISIONS, LIBELLES_DECISION, pourcentage } from "../format";

import type { CritereClassement, Decision, SonDuProjet } from "../types";

/**
 * Écran 2 : les sons du projet classés selon un critère. « Retenu » dans la
 * colonne Décision ajoute le son à la tracklist, « Écarté » l'en retire.
 */
const props = defineProps<{
  projetId: string;
  titreProjet: string;
  sons: readonly SonDuProjet[];
  verrouille: boolean;
  /** Durée et nombre de versions de chaque son (liste des sons de l'artiste). */
  infos: ReadonlyMap<string, { readonly dureeMs: number | null; readonly versions: number }>;
}>();

const CRITERES: readonly { valeur: CritereClassement; libelle: string }[] = [
  { valeur: "global", libelle: "Score global" },
  { valeur: "retention", libelle: "Rétention" },
  { valeur: "reecoutes", libelle: "Réécoutes" },
  { valeur: "votes", libelle: "Votes" },
];

const critere = ref<CritereClassement>("global");
const classement = useClassement(() => props.projetId, critere);
const remplacer = useRemplacerSons();
const erreur = ref<string>();

const parSon = computed(() => new Map(props.sons.map((son) => [son.sonId, son])));
const lignes = computed(() => {
  const classes = (classement.data.value?.elements ?? []).flatMap((entree) => {
    const son = parSon.value.get(entree.sonId);
    return son === undefined ? [] : [{ ...son, rang: entree.rang }];
  });
  const ecartes = props.sons
    .filter((son) => son.decision === "ecarte")
    .map((son) => ({ ...son, rang: null }));
  return [...classes, ...ecartes];
});

async function decider(sonId: string, decision: Decision): Promise<void> {
  erreur.value = undefined;
  const liste = props.sons.map((son) => (son.sonId === sonId ? { ...son, decision } : son));
  try {
    await remplacer.mutateAsync({ id: props.projetId, sons: liste });
    const titre = parSon.value.get(sonId)?.titre ?? "";
    annoncer(`« ${titre} » : ${LIBELLES_DECISION[decision].toLowerCase()}.`);
  } catch (probleme) {
    erreur.value =
      probleme instanceof ProblemeApi ? probleme.message : "La décision n’a pas été enregistrée.";
  }
}

const ecouter = useEcouterDansLeStudio();
async function jouer(sonId: string): Promise<void> {
  erreur.value = undefined;
  try {
    await ecouter(sonId, { projet: props.titreProjet });
  } catch (probleme) {
    erreur.value = probleme instanceof Error ? probleme.message : "Lecture impossible.";
  }
}

function detail(sonId: string): string {
  const info = props.infos.get(sonId);
  if (info === undefined) return "";
  const duree = formaterPosition(info.dureeMs ?? 0);
  return info.versions > 1 ? `${duree} · ${String(info.versions)} versions` : duree;
}

const STYLE_DECISION: Readonly<Record<Decision, string>> = {
  retenu: "border-success-line bg-success-soft text-success-text",
  candidat: "border-primary/50 bg-primary-soft text-primary-text",
  ecarte: "border-input bg-muted text-foreground-2",
};

const libelleCritere = computed(
  () => CRITERES.find((choix) => choix.valeur === critere.value)?.libelle.toLowerCase() ?? "",
);
</script>

<template>
  <section
    aria-labelledby="titre-classement"
    class="flex min-w-0 flex-col gap-3 rounded-[22px] border border-border bg-card p-5"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="titre-classement" class="m-0 text-xl font-extrabold">Classement des candidats</h2>
        <p class="mt-1 mb-0 max-w-prose text-[13px] text-foreground-2">
          « Retenu » dans la colonne Décision ajoute le son à la tracklist, « Écarté » l’en retire.
        </p>
      </div>
      <label class="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
        Trier par
        <select
          v-model="critere"
          class="h-11 rounded-[22px] border border-input bg-muted px-3 text-sm font-bold text-foreground"
        >
          <option v-for="choix in CRITERES" :key="choix.valeur" :value="choix.valeur">
            {{ choix.libelle }}
          </option>
        </select>
      </label>
    </div>

    <p v-if="sons.length === 0" class="m-0 text-sm text-foreground-2">
      Ajoute des sons au projet pour les classer.
    </p>
    <div v-else class="-mx-2 overflow-x-auto">
      <table class="w-full border-collapse text-sm">
        <caption class="sr-only">
          Classement des
          {{
            sons.length
          }}
          sons du projet, trié par
          {{
            libelleCritere
          }}
        </caption>
        <thead>
          <tr class="text-left text-xs font-semibold text-muted-foreground">
            <th scope="col" class="px-2 py-2">#</th>
            <th scope="col" class="px-2 py-2">Son</th>
            <th scope="col" class="px-2 py-2 text-right">Écoutes</th>
            <th scope="col" class="px-2 py-2">Écoute complète</th>
            <th scope="col" class="px-2 py-2 text-right">
              <abbr title="Nombre de fois qu’un passage a été rejoué">Réécoutes</abbr>
            </th>
            <th scope="col" class="px-2 py-2 text-right">Votes</th>
            <th scope="col" class="px-2 py-2">Décision</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="ligne in lignes"
            :key="ligne.sonId"
            class="border-t border-border"
            :class="ligne.decision === 'ecarte' ? 'text-muted-foreground' : ''"
          >
            <td class="px-2 py-2.5 font-bold tabular-nums">{{ ligne.rang ?? "—" }}</td>
            <th scope="row" class="px-2 py-2.5 text-left font-normal">
              <div class="flex items-center gap-3">
                <div class="relative size-12 shrink-0">
                  <Pochette
                    :graine="ligne.sonId"
                    :url="ligne.pochetteUrl"
                    class="size-12 rounded-[10px]"
                  />
                  <button
                    type="button"
                    class="absolute inset-0 m-auto inline-flex size-8 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/70"
                    :aria-label="`Écouter « ${ligne.titre} »`"
                    @click="jouer(ligne.sonId)"
                  >
                    <Icone nom="lecture" :taille="14" />
                  </button>
                </div>
                <div class="min-w-0">
                  <RouterLink
                    :to="`/sons/${ligne.sonId}/statistiques`"
                    class="block text-[15px] font-extrabold text-inherit no-underline hover:underline"
                  >
                    {{ ligne.titre }}
                  </RouterLink>
                  <span class="text-xs text-muted-foreground tabular-nums">{{
                    detail(ligne.sonId)
                  }}</span>
                </div>
              </div>
            </th>
            <td class="px-2 py-2.5 text-right text-[15px] font-bold tabular-nums">
              {{ ligne.ecoutes }}
            </td>
            <td class="px-2 py-2.5">
              <div class="flex items-center gap-3">
                <span class="h-1.5 w-24 overflow-hidden rounded-full bg-muted-2" aria-hidden="true">
                  <span
                    class="block h-full rounded-full bg-linear-to-r from-chaleur-1 to-chaleur-2"
                    :style="{ width: `${Math.round((ligne.tauxEcouteComplete ?? 0) * 100)}%` }"
                  />
                </span>
                <span class="font-bold tabular-nums">{{
                  pourcentage(ligne.tauxEcouteComplete)
                }}</span>
              </div>
            </td>
            <td class="px-2 py-2.5 text-right tabular-nums">{{ ligne.reecoutes }}</td>
            <td class="px-2 py-2.5 text-right tabular-nums">{{ ligne.votes }}</td>
            <td class="px-2 py-2.5">
              <select
                :value="ligne.decision"
                :aria-label="`Décision pour ${ligne.titre}`"
                :disabled="verrouille || remplacer.isPending.value"
                class="h-9 rounded-full border px-3 text-[13px] font-extrabold"
                :class="STYLE_DECISION[ligne.decision]"
                @change="
                  decider(ligne.sonId, ($event.target as HTMLSelectElement).value as Decision)
                "
              >
                <option v-for="choix in DECISIONS" :key="choix.valeur" :value="choix.valeur">
                  {{ choix.libelle }}
                </option>
              </select>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="erreur" role="alert" class="m-0 text-sm text-primary-text">{{ erreur }}</p>
  </section>
</template>
