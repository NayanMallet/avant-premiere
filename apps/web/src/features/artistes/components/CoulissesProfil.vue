<script setup lang="ts">
import { computed } from "vue";

import Icone from "@/shared/ui/Icone.vue";

import { useCoulissesDuProfil } from "../api/requetes";

/** Écran 11 : les chiffres de l'artiste, qu'il est seul à voir sur sa page. */
const coulisses = useCoulissesDuProfil(true);

const chiffres = computed(() => {
  const donnees = coulisses.data.value;
  if (donnees === undefined) return [];
  const ecoutes = donnees.sons.elements.reduce((total, son) => total + son.apercu.ecoutes, 0);
  const actifs = donnees.partages.filter((partage) => partage.statut === "actif").length;
  return [
    { valeur: ecoutes, libelle: ecoutes > 1 ? "écoutes" : "écoute" },
    { valeur: actifs, libelle: actifs > 1 ? "liens actifs" : "lien actif" },
    { valeur: donnees.sons.pagination.total, libelle: "sons" },
    { valeur: donnees.projets.pagination.total, libelle: "projets" },
  ];
});
</script>

<template>
  <div v-if="chiffres.length > 0" class="flex flex-col items-start gap-1.5 pb-1.5">
    <dl class="m-0 flex flex-wrap gap-x-7 gap-y-2" aria-label="Tes chiffres">
      <div v-for="chiffre in chiffres" :key="chiffre.libelle" class="flex flex-col-reverse">
        <dt class="text-xs text-muted-foreground">{{ chiffre.libelle }}</dt>
        <dd class="m-0 text-2xl leading-7 font-extrabold tabular-nums">
          {{ chiffre.valeur.toLocaleString("fr-FR") }}
        </dd>
      </div>
    </dl>
    <p class="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
      <Icone nom="cadenas" :taille="12" /> Chiffres visibles seulement par toi
    </p>
  </div>
</template>
