import "@/styles/main.css";

import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { createPinia } from "pinia";
import { createApp } from "vue";

import { creerClientApi, fournirClientApi } from "@/shared/api/client";

import App from "./App.vue";
import { creerRouteur } from "./routeur";

/** Point d'entrée : fournisseurs (état serveur, état client, client HTTP) et routeur. */
const client = creerClientApi();
const cache = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false } },
});

const application = createApp(App);
application.use(createPinia());
application.use(VueQueryPlugin, { queryClient: cache });
fournirClientApi(application, client);
application.use(creerRouteur(client, cache));
application.mount("#app");
