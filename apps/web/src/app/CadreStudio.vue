<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from "vue-router";

import { useDeconnexion, useMonCompte } from "@/features/compte";
import BoutonTheme from "@/shared/ui/BoutonTheme.vue";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";
import Logo from "@/shared/ui/Logo.vue";

import MiniLecteur from "./MiniLecteur.vue";

/** Le cadre des pages de l'artiste : navigation principale, compte et thème. */
const routeur = useRouter();
const compte = useMonCompte();
const deconnexion = useDeconnexion();

const LIENS = [
  { vers: "/studio", libelle: "Accueil", icone: "accueil" },
  { vers: "/projets", libelle: "Projets", icone: "projets" },
  { vers: "/sons", libelle: "Sons", icone: "sons" },
  { vers: "/importer", libelle: "Importer", icone: "importer" },
  { vers: "/sondages", libelle: "Sondages", icone: "sondages" },
] as const;

async function seDeconnecter(): Promise<void> {
  await deconnexion.mutateAsync();
  await routeur.push("/connexion");
}
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <div class="flex flex-auto flex-wrap items-stretch">
      <a
        href="#contenu"
        class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-inverse focus:px-3 focus:py-2 focus:text-inverse-foreground"
        >Aller au contenu</a
      >
      <nav
        aria-label="Navigation principale"
        class="sticky top-0 flex h-dvh max-w-[244px] flex-[1_1_216px] flex-col gap-5 border-r border-border bg-card px-3.5 pt-[22px] pb-6"
      >
        <div class="px-2"><Logo :taille="30" /></div>
        <ul class="m-0 flex list-none flex-col gap-0.5 p-0">
          <li v-for="lien in LIENS" :key="lien.vers">
            <RouterLink
              :to="lien.vers"
              class="flex min-h-11 items-center gap-3 rounded-[10px] px-2.5 text-[15px] font-medium text-foreground-2 no-underline hover:bg-muted"
              active-class="bg-muted-2 font-semibold text-foreground"
            >
              <Icone :nom="lien.icone" />
              {{ lien.libelle }}
            </RouterLink>
          </li>
        </ul>
        <div class="mt-auto flex flex-col gap-2 rounded-[14px] bg-muted p-1.5">
          <div class="flex items-center gap-2.5 px-1.5 py-0.5">
            <span
              aria-hidden="true"
              class="flex size-9 shrink-0 items-center justify-center rounded-[18px] bg-[linear-gradient(140deg,#FFC47E,#9B6FD6)] text-[15px] font-extrabold text-[#1A1206]"
            >
              {{ compte.data.value?.prenom.charAt(0).toUpperCase() }}
            </span>
            <span class="min-w-0 truncate text-sm font-bold">{{ compte.data.value?.prenom }}</span>
            <span class="ml-auto"><BoutonTheme /></span>
          </div>
          <RouterLink
            to="/profil"
            class="flex min-h-11 items-center gap-3 rounded-[10px] px-2.5 text-sm font-semibold text-foreground-2 no-underline hover:bg-muted-2"
            active-class="bg-muted-2 text-foreground"
          >
            <Icone nom="profil" />
            Mon profil
          </RouterLink>
          <RouterLink
            to="/reglages"
            class="flex min-h-11 items-center gap-3 rounded-[10px] px-2.5 text-sm font-semibold text-foreground-2 no-underline hover:bg-muted-2"
            active-class="bg-muted-2 text-foreground"
          >
            <Icone nom="reglages" />
            Réglages
          </RouterLink>
          <div class="flex">
            <Button
              variante="secondaire"
              type="button"
              class="w-full"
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
    <MiniLecteur />
  </div>
</template>
