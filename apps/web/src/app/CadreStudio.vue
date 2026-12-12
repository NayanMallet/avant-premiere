<script setup lang="ts">
import { computed } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";

import { useArtiste } from "@/features/artistes";
import { useDeconnexion, useMonCompte } from "@/features/compte";
import { ProjetsRecents } from "@/features/projets";
import AppLogo from "@/shared/ui/AppLogo.vue";
import BoutonTheme from "@/shared/ui/BoutonTheme.vue";
import { Button } from "@/shared/ui/button";
import Icone from "@/shared/ui/Icone.vue";

import MiniLecteur from "./MiniLecteur.vue";

/** Le cadre des pages de l'artiste : navigation principale, compte et thème. */
const routeur = useRouter();
const route = useRoute();

/** Écrans 9 et 10 : pas de menu, une barre en haut et ✕ pour revenir. */
const pleinEcran = computed(() => route.meta.pleinEcran);
const retour = computed(() => {
  const cible = pleinEcran.value?.retour ?? "/studio";
  const { id } = route.params;
  return typeof id === "string" ? cible.replace(":id", id) : cible;
});
const compte = useMonCompte();
const deconnexion = useDeconnexion();
/** La photo du profil public (ligne 23), pour l'avatar du menu. */
const artiste = useArtiste(() => compte.data.value?.artiste?.slug);
const photo = computed(() => artiste.data.value?.photoUrl ?? null);
const nom = computed(() => artiste.data.value?.nomScene ?? compte.data.value?.prenom ?? "");

/** Le menu de la maquette ; « Importer » est dans la page Sons, l'accueil derrière le logo. */
const LIENS = [
  { vers: "/projets", libelle: "Projets", icone: "projets" },
  { vers: "/sons", libelle: "Sons", icone: "sons" },
  { vers: "/partages", libelle: "Partages", icone: "lien" },
  { vers: "/sondages", libelle: "Sondages", icone: "sondages" },
  { vers: "/statistiques", libelle: "Statistiques", icone: "statistiques" },
] as const;

async function seDeconnecter(): Promise<void> {
  await deconnexion.mutateAsync();
  await routeur.push("/connexion");
}
</script>

<template>
  <div v-if="pleinEcran" class="flex min-h-dvh flex-col">
    <a
      href="#contenu"
      class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-inverse focus:px-3 focus:py-2 focus:text-inverse-foreground"
      >Aller au contenu</a
    >
    <header
      class="sticky top-0 z-10 flex min-h-[74px] items-center gap-4 border-b border-border bg-background/90 px-6 backdrop-blur-md"
    >
      <RouterLink to="/studio" class="rounded-[10px] text-foreground no-underline">
        <AppLogo class="h-7" />
        <span class="sr-only">Accueil du studio</span>
      </RouterLink>
      <span class="h-6 w-px bg-border" aria-hidden="true" />
      <p class="m-0 flex-auto text-base font-bold text-foreground-2">{{ route.meta.titre }}</p>
      <BoutonTheme />
      <RouterLink
        :to="retour"
        class="grid size-11 place-items-center rounded-full text-foreground-2 hover:bg-muted"
        :aria-label="`Fermer : ${route.meta.titre}`"
      >
        <Icone nom="fermer" />
      </RouterLink>
    </header>
    <main
      id="contenu"
      tabindex="-1"
      class="mx-auto w-full max-w-[1160px] flex-auto px-8 pt-7 pb-28"
    >
      <RouterView />
    </main>
    <MiniLecteur />
  </div>
  <div v-else class="flex min-h-dvh flex-col">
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
        <RouterLink
          to="/studio"
          class="self-start rounded-[10px] px-2 text-foreground no-underline"
        >
          <AppLogo class="h-8" />
          <span class="sr-only">Accueil du studio</span>
        </RouterLink>
        <ul class="m-0 flex list-none flex-col gap-0.5 p-0">
          <li v-for="lien in LIENS" :key="lien.vers">
            <RouterLink
              :to="lien.vers"
              class="flex min-h-11 items-center gap-3 rounded-[10px] px-2.5 text-[15px] font-medium text-foreground-2 no-underline hover:bg-muted hover:text-foreground"
              active-class="bg-muted-2 font-semibold text-foreground [&_svg]:text-marque"
            >
              <Icone :nom="lien.icone" :epaisseur="2.25" />
              {{ lien.libelle }}
            </RouterLink>
          </li>
        </ul>
        <ProjetsRecents />
        <div class="mt-auto flex flex-col gap-1">
          <div class="flex items-center gap-0.5 rounded-[14px] bg-muted p-1">
            <RouterLink
              to="/profil"
              class="flex min-h-11 min-w-0 flex-auto items-center gap-2 rounded-[10px] px-1 py-0.5 text-foreground no-underline hover:bg-muted-2"
              active-class="bg-muted-2"
            >
              <img
                v-if="photo"
                :src="photo"
                alt=""
                class="size-9 shrink-0 rounded-full object-cover"
              />
              <span
                v-else
                aria-hidden="true"
                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#FFC47E,#9B6FD6)] text-[15px] font-extrabold text-[#1A1206]"
              >
                {{ nom.charAt(0).toUpperCase() }}
              </span>
              <span class="min-w-0 flex-auto">
                <span class="block truncate text-sm leading-[18px] font-bold">{{ nom }}</span>
                <span
                  class="block truncate text-xs leading-4 whitespace-nowrap text-muted-foreground"
                  >Mon profil</span
                >
              </span>
            </RouterLink>
            <RouterLink
              to="/reglages"
              aria-label="Réglages"
              title="Réglages"
              class="flex size-9 shrink-0 items-center justify-center rounded-full text-foreground-2 hover:bg-muted-2"
              active-class="bg-muted-2 text-foreground"
            >
              <Icone nom="reglages" :taille="18" />
            </RouterLink>
            <BoutonTheme class="size-9 min-h-9 min-w-9 shrink-0" />
          </div>
          <Button
            variante="lien"
            type="button"
            class="self-center"
            :disabled="deconnexion.isPending.value"
            @click="seDeconnecter"
          >
            Se déconnecter
          </Button>
        </div>
      </nav>
      <main id="contenu" tabindex="-1" class="min-w-0 flex-[999_1_640px] px-8 pt-6 pb-7">
        <RouterView />
      </main>
    </div>
    <MiniLecteur />
  </div>
</template>
