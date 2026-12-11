import { createRouter, createWebHistory } from "vue-router";

import { compteConnecte } from "@/features/compte";

import type { ClientApi } from "@/shared/api/client";
import type { QueryClient } from "@tanstack/vue-query";
import type { RouteRecordRaw, Router, RouterHistory } from "vue-router";

declare module "vue-router" {
  interface RouteMeta {
    /** La page demande une session ; sinon, direction la connexion. */
    connexionRequise?: boolean;
    /** Page de connexion : une personne déjà connectée va à son studio. */
    invitesSeulement?: boolean;
    titre: string;
    /**
     * Écrans 9 et 10 : la page occupe tout l'écran, sous une barre « logo ·
     * titre · ✕ » ; ✕ ramène à l'adresse donnée (`:id` remplacé).
     */
    pleinEcran?: { readonly retour: string };
  }
}

/** Le lien de partage, ouvert par un proche sans compte (écrans 1 et 13). */
const ROUTE_ECOUTE: RouteRecordRaw = {
  path: "/p/:jeton",
  component: () => import("@/pages/EcoutePage.vue"),
  props: true,
  meta: { titre: "Écoute" },
};

/** Les pages de l'artiste, dans le cadre du studio (navigation principale). */
const ROUTES_STUDIO: RouteRecordRaw[] = [
  {
    path: "studio",
    component: () => import("@/pages/StudioPage.vue"),
    meta: { titre: "Studio", connexionRequise: true },
  },
  {
    path: "sons",
    component: () => import("@/pages/SonsPage.vue"),
    meta: { titre: "Sons", connexionRequise: true },
  },
  {
    path: "sons/:id",
    component: () => import("@/pages/ModifierSonPage.vue"),
    props: true,
    meta: { titre: "Modifier le son", connexionRequise: true, pleinEcran: { retour: "/sons" } },
  },
  {
    path: "importer",
    component: () => import("@/pages/ImporterPage.vue"),
    meta: { titre: "Importer", connexionRequise: true },
  },
  {
    path: "importer/infos",
    component: () => import("@/pages/ImporterInfosPage.vue"),
    props: (route) => ({
      sons: typeof route.query.sons === "string" ? route.query.sons : "",
    }),
    meta: { titre: "Infos des sons", connexionRequise: true },
  },
  {
    path: "partages",
    component: () => import("@/pages/PartagesPage.vue"),
    meta: { titre: "Partages", connexionRequise: true },
  },
  {
    path: "statistiques",
    component: () => import("@/pages/StatistiquesPage.vue"),
    meta: { titre: "Statistiques", connexionRequise: true },
  },
  {
    path: "sons/:id/statistiques",
    component: () => import("@/pages/StatistiquesSonPage.vue"),
    props: true,
    meta: { titre: "Statistiques du son", connexionRequise: true },
  },
  {
    path: "projets",
    component: () => import("@/pages/ProjetsPage.vue"),
    meta: { titre: "Projets", connexionRequise: true },
  },
  {
    path: "projets/nouveau",
    component: () => import("@/pages/NouveauProjetPage.vue"),
    meta: { titre: "Nouveau projet", connexionRequise: true, pleinEcran: { retour: "/projets" } },
  },
  {
    path: "projets/:id",
    component: () => import("@/pages/ProjetPage.vue"),
    props: true,
    meta: { titre: "Projet", connexionRequise: true },
  },
  {
    path: "projets/:id/modifier",
    component: () => import("@/pages/ModifierProjetPage.vue"),
    props: true,
    meta: {
      titre: "Modifier le projet",
      connexionRequise: true,
      pleinEcran: { retour: "/projets/:id" },
    },
  },
  {
    path: "sondages",
    component: () => import("@/pages/SondagesPage.vue"),
    meta: { titre: "Sondages", connexionRequise: true },
  },
  {
    path: "reglages",
    component: () => import("@/pages/ReglagesPage.vue"),
    meta: { titre: "Réglages", connexionRequise: true },
  },
  {
    path: "profil",
    component: () => import("@/pages/ProfilPage.vue"),
    meta: { titre: "Profil", connexionRequise: true },
  },
];

/** La page publique d'un artiste (écran 11), ouverte à tous. */
const ROUTE_ARTISTE: RouteRecordRaw = {
  path: "/a/:slug",
  component: () => import("@/pages/ArtistePage.vue"),
  props: true,
  meta: { titre: "Artiste" },
};

/** Routes de l'application ; chaque page est chargée à la demande (découpage par route). */
export function creerRouteur(
  client: ClientApi,
  cache: QueryClient,
  historique: RouterHistory = createWebHistory(),
): Router {
  const routeur = createRouter({
    history: historique,
    routes: [
      {
        path: "/connexion",
        component: () => import("@/pages/ConnexionPage.vue"),
        meta: { titre: "Connexion", invitesSeulement: true },
      },
      {
        path: "/connexion/lien/:jeton",
        component: () => import("@/pages/LienConnexionPage.vue"),
        props: true,
        meta: { titre: "Connexion par lien" },
      },
      {
        path: "/confirmer-email/:jeton",
        component: () => import("@/pages/ConfirmationEmailPage.vue"),
        props: true,
        meta: { titre: "Confirmation de l’adresse" },
      },
      ROUTE_ECOUTE,
      ROUTE_ARTISTE,
      {
        path: "/",
        redirect: "/studio",
        component: () => import("@/app/CadreStudio.vue"),
        meta: { titre: "Studio", connexionRequise: true },
        children: ROUTES_STUDIO,
      },
      {
        path: "/:chemin(.*)*",
        component: () => import("@/pages/PageIntrouvable.vue"),
        meta: { titre: "Page introuvable" },
      },
    ],
  });

  routeur.beforeEach(async (vers) => {
    if (vers.meta.connexionRequise !== true && vers.meta.invitesSeulement !== true) return true;
    const compte = await compteConnecte(client, cache);
    if (vers.meta.connexionRequise === true && compte === null) {
      return { path: "/connexion", query: { suite: vers.fullPath } };
    }
    if (vers.meta.invitesSeulement === true && compte !== null) return { path: "/studio" };
    return true;
  });

  routeur.afterEach((vers) => {
    document.title = `${vers.meta.titre} · Avant-première`;
  });

  // Une nouvelle page s'ouvre en haut, pas à la hauteur de la page quittée.
  routeur.afterEach((vers, depuis) => {
    if (vers.path !== depuis.path && typeof window.scrollTo === "function") window.scrollTo(0, 0);
  });
  return routeur;
}
