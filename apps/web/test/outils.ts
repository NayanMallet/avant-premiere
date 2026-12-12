import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { render } from "@testing-library/vue";
import { createPinia } from "pinia";
import { createMemoryHistory } from "vue-router";

import App from "@/app/App.vue";
import { creerRouteur } from "@/app/routeur";
import { creerClientApi, fournirClientApi } from "@/shared/api/client";

import type { components } from "@avant-premiere/contract";
import type { RenderResult } from "@testing-library/vue";
import type { RouteLocationRaw, Router } from "vue-router";

type Compte = components["schemas"]["Compte"];

/** Une réponse simulée : statut et corps JSON (problem+json dès 400). */
export interface ReponseSimulee {
  readonly statut: number;
  readonly corps?: unknown;
}

type Gestionnaire = (requete: Request) => ReponseSimulee | Promise<ReponseSimulee>;

/** Routes simulées de l'API, indexées par « MÉTHODE /chemin » (sans le préfixe /v1). */
export type ApiSimulee = Record<string, Gestionnaire>;

export const COMPTE: Compte = {
  id: "u_01jf8z6k4m9t2b7c3d5e6f7g8h",
  email: "lea@exemple.fr",
  prenom: "Léa Nova",
  role: "artiste",
};

export const SESSION: components["schemas"]["Session"] = {
  compte: { id: COMPTE.id, prenom: COMPTE.prenom, role: COMPTE.role },
  expireLe: "2027-01-08T10:00:00Z",
};

const TYPE = "https://api.avant-premiere.example/problemes/";

/** Corps problem details (RFC 9457) d'un slug, avec les erreurs par champ éventuelles. */
export function probleme(
  slug: string,
  statut: number,
  erreurs?: readonly { pointer: string; detail: string }[],
): ReponseSimulee {
  const corps = { type: `${TYPE}${slug}`, title: slug, status: statut, detail: `Détail ${slug}.` };
  return { statut, corps: erreurs === undefined ? corps : { ...corps, errors: erreurs } };
}

/** Pas de session : GET /comptes/moi répond 401. */
export const SANS_SESSION: Gestionnaire = () => probleme("non-authentifie", 401);

/** fetch simulé : appelle le gestionnaire de la route, ou échoue (route non prévue). */
function fetchSimule(api: ApiSimulee): typeof globalThis.fetch {
  return async (entree) => {
    const requete = entree instanceof Request ? entree : new Request(entree);
    const chemin = new URL(requete.url).pathname.replace(/^\/v1/u, "");
    const gestionnaire = api[`${requete.method} ${chemin}`];
    if (gestionnaire === undefined)
      throw new TypeError(`Route non simulée : ${requete.method} ${chemin}`);
    const { statut, corps } = await gestionnaire(requete);
    const enTetes = {
      "content-type": statut >= 400 ? "application/problem+json" : "application/json",
    };
    return new Response(corps === undefined ? null : JSON.stringify(corps), {
      status: statut,
      headers: enTetes,
    });
  };
}

export interface Application extends RenderResult {
  readonly routeur: Router;
}

/** Monte l'application entière (routeur, gardes, état serveur) sur un chemin de départ. */
export async function monterApplication(
  chemin: RouteLocationRaw,
  api: ApiSimulee,
): Promise<Application> {
  const client = creerClientApi({ baseUrl: "http://localhost/v1", fetch: fetchSimule(api) });
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const routeur = creerRouteur(client, cache, createMemoryHistory());
  await routeur.push(chemin);
  await routeur.isReady();
  const rendu = render(App, {
    global: {
      plugins: [
        createPinia(),
        [VueQueryPlugin, { queryClient: cache }],
        routeur,
        {
          install: (application) => {
            fournirClientApi(application, client);
          },
        },
      ],
    },
  });
  return Object.assign(rendu, { routeur });
}
