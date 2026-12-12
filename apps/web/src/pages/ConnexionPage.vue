<script setup lang="ts">
import { computed } from "vue";
import { useRoute, useRouter } from "vue-router";

import { PanneauConnexion } from "@/features/compte";
import AppLogo from "@/shared/ui/AppLogo.vue";

import type { VueConnexion } from "@/features/compte";

const route = useRoute();
const routeur = useRouter();

const VUES: readonly VueConnexion[] = ["connexion", "inscription", "lien"];
const vueInitiale = computed(() => VUES.find((vue) => vue === route.query.vue) ?? "connexion");
/** Destination après connexion : un chemin interne seulement (pas de redirection ouverte). */
const suite = computed(() => {
  const demandee = route.query.suite;
  return typeof demandee === "string" && demandee.startsWith("/") && !demandee.startsWith("//")
    ? demandee
    : "/studio";
});
</script>

<template>
  <div class="flex min-h-dvh">
    <div
      aria-hidden="true"
      class="relative flex-1 basis-1/2 overflow-hidden max-[760px]:hidden"
      style="
        background:
          radial-gradient(circle at 70% 30%, #ffd493 0 9%, rgb(255 212 147 / 0) 10%),
          radial-gradient(130% 70% at 60% 110%, rgb(240 150 80 / 0.85) 0%, rgb(240 150 80 / 0) 60%),
          linear-gradient(172deg, #11143a 0%, #2b2364 46%, #66387a 70%, #d9824f 100%);
      "
    >
      <div class="absolute top-10 left-12"><AppLogo fond="sombre" class="h-10" /></div>
      <div class="absolute right-12 bottom-14 left-12 text-white">
        <p class="m-0 font-display text-[44px] leading-[50px] font-extrabold tracking-[-0.04em]">
          Fais écouter tes sons avant tout le monde.
        </p>
        <p class="mt-3.5 mb-0 text-[17px] leading-[26px] text-white/85">
          Des liens de partage privés, les avis de tes proches à la seconde près, et les chiffres
          pour choisir ce qui sort.
        </p>
      </div>
    </div>
    <main
      class="flex min-w-0 flex-1 basis-1/2 items-center justify-center px-6 py-10 max-[760px]:items-start max-[760px]:px-5 max-[760px]:pt-5 max-[760px]:pb-8"
    >
      <PanneauConnexion
        :key="vueInitiale"
        :vue-initiale="vueInitiale"
        :suite="suite"
        @connecte="routeur.push(suite)"
      />
    </main>
  </div>
</template>
