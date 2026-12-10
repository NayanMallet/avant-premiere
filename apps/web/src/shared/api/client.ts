import createClient from "openapi-fetch";
import { inject } from "vue";

import type { paths } from "@avant-premiere/contract";
import type { App, InjectionKey } from "vue";

export type ClientApi = ReturnType<typeof createClient<paths>>;

export interface OptionsClient {
  /** `/v1` en navigateur (même origine, via le proxy de Vite ou le serveur web). */
  readonly baseUrl?: string;
  readonly fetch?: typeof globalThis.fetch;
}

/**
 * Client HTTP typé par le contrat : chemins, corps et réponses viennent des
 * types générés par openapi-typescript, aucun n'est écrit à la main.
 */
export function creerClientApi(options: OptionsClient = {}): ClientApi {
  return createClient<paths>({
    baseUrl: options.baseUrl ?? "/v1",
    credentials: "include",
    headers: { accept: "application/json" },
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });
}

const CLE_CLIENT: InjectionKey<ClientApi> = Symbol("client-api");

export function fournirClientApi(application: App, client: ClientApi): void {
  application.provide(CLE_CLIENT, client);
}

export function utiliserClientApi(): ClientApi {
  const client = inject(CLE_CLIENT);
  if (client === undefined) throw new Error("Client API non fourni : appeler fournirClientApi.");
  return client;
}
