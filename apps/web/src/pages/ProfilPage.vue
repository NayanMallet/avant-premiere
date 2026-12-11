<script setup lang="ts">
import { computed, ref } from "vue";

import { ModifierProfil, PageArtiste, useArtiste, useSonsArtiste } from "@/features/artistes";
import { useMonCompte } from "@/features/compte";
import { Button } from "@/shared/ui/button";

import type { PointDeVue } from "@/features/artistes";

/** Écran 11 côté studio : ma page d'artiste, vue par moi ou par un visiteur. */
const compte = useMonCompte();
const slug = computed(() => compte.data.value?.artiste?.slug ?? undefined);
const artiste = useArtiste(slug);
const sons = useSonsArtiste(slug);

const pointDeVue = ref<PointDeVue>("moi");
const VUES: readonly { valeur: PointDeVue; libelle: string }[] = [
  { valeur: "moi", libelle: "Moi" },
  { valeur: "visiteur", libelle: "Visiteur" },
];
const edition = ref(false);
</script>

<template>
  <div class="flex flex-col gap-5">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h1 class="m-0 text-4xl font-extrabold tracking-tight">Profil</h1>
        <p class="m-0 mt-1.5 text-[15px] text-muted-foreground">
          Ta page d’artiste : ce que voient tes proches et les visiteurs.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <div
          role="group"
          aria-labelledby="voir-comme"
          class="flex items-center gap-1 rounded-[26px] bg-muted p-1"
        >
          <span id="voir-comme" class="pr-1.5 pl-3 text-[13px] font-semibold text-muted-foreground">
            Voir ma page comme
          </span>
          <button
            v-for="vue in VUES"
            :key="vue.valeur"
            type="button"
            :aria-pressed="pointDeVue === vue.valeur"
            class="min-h-11 rounded-[22px] px-3.5 text-sm font-bold"
            :class="
              pointDeVue === vue.valeur
                ? 'bg-inverse text-inverse-foreground'
                : 'bg-transparent text-foreground-2'
            "
            @click="pointDeVue = vue.valeur"
          >
            {{ vue.libelle }}
          </button>
        </div>
        <Button type="button" aria-haspopup="dialog" @click="edition = true">
          Modifier le profil
        </Button>
      </div>
    </header>

    <p v-if="compte.data.value && !compte.data.value.artiste" class="m-0">
      Seul un compte d’artiste a une page.
    </p>
    <p v-else-if="artiste.isPending.value" class="m-0 text-muted-foreground">Chargement…</p>
    <p v-else-if="artiste.isError.value" role="alert" class="m-0 font-bold text-danger-text">
      Impossible de charger ta page.
    </p>
    <template v-else-if="artiste.data.value">
      <p
        v-if="pointDeVue === 'visiteur'"
        class="m-0 rounded-[14px] border border-border bg-muted px-4 py-3 text-sm"
      >
        Aperçu : voici ta page telle qu’un visiteur la voit, sans lien de partage.
      </p>
      <PageArtiste
        :artiste="artiste.data.value"
        :sons="sons.data.value?.elements ?? []"
        :point-de-vue="pointDeVue"
        @modifier="edition = true"
      />
      <ModifierProfil v-if="edition" :artiste="artiste.data.value" @fermer="edition = false" />
    </template>
  </div>
</template>
