<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";

import Pochette from "@/shared/ui/Pochette.vue";

import type { Artiste } from "../types";

/**
 * Écran 11, vue invitée (« Partagé avec toi, Léa ») : le son ou le projet que
 * le lien de l'invité ouvre, et le chemin pour y revenir (écart M7g).
 */
const props = defineProps<{
  partage: NonNullable<Artiste["partageAvecToi"]>;
  jeton: string;
  nomScene: string;
}>();

const JOUR = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const meta = computed(() =>
  [
    props.partage.cible === "son" ? "Son" : "Projet",
    `partagé avec toi le ${JOUR.format(new Date(props.partage.partageLe))}`,
    props.partage.expireLe === null
      ? null
      : `jusqu’au ${JOUR.format(new Date(props.partage.expireLe))}`,
  ]
    .filter(Boolean)
    .join(" · "),
);
</script>

<template>
  <section
    aria-labelledby="titre-partage-avec-toi"
    class="flex flex-col gap-3.5 rounded-[22px] border border-border bg-card p-5"
  >
    <h2 id="titre-partage-avec-toi" class="m-0 text-xl font-extrabold">Partagé avec toi</h2>
    <p class="m-0 text-sm text-foreground-2">
      Un inédit de {{ nomScene }}, rien que pour ses proches. Ton avis compte.
    </p>
    <div class="flex items-center gap-3.5">
      <Pochette
        :graine="jeton"
        :url="partage.pochetteUrl"
        class="size-[52px] shrink-0 rounded-[9px]"
      />
      <span class="min-w-0 flex-auto">
        <span class="block truncate text-[15px] font-bold">{{ partage.titre }}</span>
        <span class="block text-[13px] text-muted-foreground">{{ meta }}</span>
      </span>
      <RouterLink
        :to="`/p/${jeton}`"
        :aria-label="`Écouter « ${partage.titre} »`"
        class="inline-flex min-h-11 items-center rounded-[22px] bg-primary px-4 text-sm font-bold text-primary-foreground no-underline hover:brightness-105"
      >
        Écouter
      </RouterLink>
    </div>
  </section>
</template>
