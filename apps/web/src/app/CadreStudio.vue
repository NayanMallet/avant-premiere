<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from "vue-router";

import { useDeconnexion, useMonCompte } from "@/features/compte";
import BoutonTheme from "@/shared/ui/BoutonTheme.vue";
import { Button } from "@/shared/ui/button";
import Logo from "@/shared/ui/Logo.vue";

/** Le cadre des pages de l'artiste : navigation principale, compte et thème. */
const routeur = useRouter();
const compte = useMonCompte();
const deconnexion = useDeconnexion();

const LIENS = [
  { vers: "/studio", libelle: "Accueil" },
  { vers: "/sons", libelle: "Sons" },
  { vers: "/importer", libelle: "Importer" },
  { vers: "/sondages", libelle: "Sondages" },
] as const;

async function seDeconnecter(): Promise<void> {
  await deconnexion.mutateAsync();
  await routeur.push("/connexion");
}
</script>

<template>
  <div class="flex min-h-dvh flex-wrap items-stretch">
    <a
      href="#contenu"
      class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-inverse focus:px-3 focus:py-2 focus:text-inverse-foreground"
      >Aller au contenu</a
    >
    <nav
      aria-label="Navigation principale"
      class="flex max-w-[244px] flex-[1_1_216px] flex-col gap-5 border-r border-border px-3.5 pt-[22px] pb-6"
    >
      <div class="px-2"><Logo :taille="30" /></div>
      <ul class="m-0 flex list-none flex-col gap-0.5 p-0">
        <li v-for="lien in LIENS" :key="lien.vers">
          <RouterLink
            :to="lien.vers"
            class="flex min-h-11 items-center rounded-[10px] px-2.5 text-[15px] font-medium text-foreground-2 no-underline hover:bg-muted"
            exact-active-class="bg-muted-2 font-semibold text-foreground"
          >
            {{ lien.libelle }}
          </RouterLink>
        </li>
      </ul>
      <div class="mt-auto flex flex-col gap-2 px-2">
        <span class="text-sm font-bold">{{ compte.data.value?.prenom }}</span>
        <div class="flex items-center gap-2">
          <BoutonTheme />
          <Button
            variante="secondaire"
            type="button"
            :disabled="deconnexion.isPending.value"
            @click="seDeconnecter"
          >
            Se déconnecter
          </Button>
        </div>
      </div>
    </nav>
    <main id="contenu" tabindex="-1" class="min-w-0 flex-[999_1_640px] px-8 pt-6 pb-7">
      <RouterView />
    </main>
  </div>
</template>
