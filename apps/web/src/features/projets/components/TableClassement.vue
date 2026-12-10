<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";

import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";

import { useClassement, useRemplacerSons } from "../api/requetes";
import { DECISIONS, LIBELLES_DECISION, pourcentage } from "../format";

import type { CritereClassement, Decision, SonDuProjet } from "../types";

/**
 * Écran 2 : les sons du projet classés selon un critère. « Retenu » dans la
 * colonne Décision ajoute le son à la tracklist, « Écarté » l'en retire.
 */
const props = defineProps<{
  projetId: string;
  sons: readonly SonDuProjet[];
  verrouille: boolean;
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

const libelleCritere = computed(
  () => CRITERES.find((choix) => choix.valeur === critere.value)?.libelle.toLowerCase() ?? "",
);
</script>

<template>
  <section aria-labelledby="titre-classement" class="flex flex-col gap-3">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="titre-classement" class="m-0 text-xl font-extrabold">Classement des candidats</h2>
        <p class="mt-1 mb-0 max-w-prose text-sm text-foreground-2">
          « Retenu » dans la colonne Décision ajoute le son à la tracklist, « Écarté » l’en retire.
        </p>
      </div>
      <label class="flex flex-col gap-1 text-sm font-bold">
        Trier par
        <select
          v-model="critere"
          class="h-11 rounded-md border border-input bg-muted px-3 text-sm font-normal"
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
    <div v-else class="overflow-x-auto rounded-[22px] border border-border bg-card">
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
          <tr class="border-b border-border text-left text-xs text-muted-foreground uppercase">
            <th scope="col" class="p-3">#</th>
            <th scope="col" class="p-3">Son</th>
            <th scope="col" class="p-3 text-right">Écoutes</th>
            <th scope="col" class="p-3 text-right">Écoute complète</th>
            <th scope="col" class="p-3 text-right">
              <abbr title="Nombre de fois qu’un passage a été rejoué" class="no-underline">
                Réécoutes
              </abbr>
            </th>
            <th scope="col" class="p-3 text-right">Votes</th>
            <th scope="col" class="p-3">Décision</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="ligne in lignes"
            :key="ligne.sonId"
            class="border-b border-border last:border-0"
            :class="ligne.decision === 'ecarte' ? 'text-muted-foreground' : ''"
          >
            <td class="p-3 font-bold tabular-nums">{{ ligne.rang ?? "—" }}</td>
            <th scope="row" class="p-3 text-left font-bold">
              <RouterLink :to="`/sons/${ligne.sonId}/statistiques`" class="text-foreground">
                {{ ligne.titre }}
              </RouterLink>
            </th>
            <td class="p-3 text-right tabular-nums">{{ ligne.ecoutes }}</td>
            <td class="p-3 text-right tabular-nums">
              {{ pourcentage(ligne.tauxEcouteComplete) }}
            </td>
            <td class="p-3 text-right tabular-nums">{{ ligne.reecoutes }}</td>
            <td class="p-3 text-right tabular-nums">{{ ligne.votes }}</td>
            <td class="p-3">
              <select
                :value="ligne.decision"
                :aria-label="`Décision pour ${ligne.titre}`"
                :disabled="verrouille || remplacer.isPending.value"
                class="h-11 rounded-md border border-input bg-muted px-2 text-sm"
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
