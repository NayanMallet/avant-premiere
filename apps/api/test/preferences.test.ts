import { PREFERENCES_PAR_DEFAUT } from "@avant-premiere/core";
import { beforeEach, describe, expect, it } from "vitest";

import { connecterArtiste, creerApi, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";

let api: Api;
let session: string;

beforeEach(async () => {
  api = await creerApi();
  ({ session } = await connecterArtiste(api));
});

function appeler(method: "GET" | "PUT", url: string, payload?: object) {
  return api.application.inject({
    method,
    url,
    cookies: { session },
    ...(payload === undefined ? {} : { payload }),
  });
}

const REGLEES = {
  nouveauxSons: { ...PREFERENCES_PAR_DEFAUT.nouveauxSons, genre: "rap" },
  partages: { ...PREFERENCES_PAR_DEFAUT.partages, expirationJours: null, ecoutesMax: null },
};

describe("/v1/comptes/moi/preferences (lignes 11 et 12)", () => {
  it("200 : les valeurs par défaut, puis celles enregistrées", async () => {
    const lues = await appeler("GET", "/v1/comptes/moi/preferences");
    expect(lues.statusCode).toBe(200);
    expect(lues.json()).toEqual(PREFERENCES_PAR_DEFAUT);
    verifierContrat("lirePreferences", lues);

    const remplacees = await appeler("PUT", "/v1/comptes/moi/preferences", REGLEES);
    expect(remplacees.statusCode).toBe(200);
    verifierContrat("remplacerPreferences", remplacees);
    expect((await appeler("GET", "/v1/comptes/moi/preferences")).json()).toEqual(REGLEES);
  });

  it("422 valeurs-invalides : un champ manquant ou une durée hors bornes", async () => {
    const reponse = await appeler("PUT", "/v1/comptes/moi/preferences", {
      ...REGLEES,
      partages: { ...REGLEES.partages, expirationJours: 400 },
    });
    expect(reponse.statusCode).toBe(422);
    expect(problemeDe(reponse).type).toBe(TYPE("valeurs-invalides"));
    verifierContrat("remplacerPreferences", reponse);
  });

  it("401 non-authentifie : sans session", async () => {
    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi/preferences",
    });
    expect(reponse.statusCode).toBe(401);
    verifierContrat("lirePreferences", reponse);
  });
});

describe("/v1/comptes/moi/preferences-notifications (lignes 13 et 14)", () => {
  const URL = "/v1/comptes/moi/preferences-notifications";

  it("200 : lit et remplace, heures calmes comprises", async () => {
    const lues = await appeler("GET", URL);
    expect(lues.statusCode).toBe(200);
    verifierContrat("lirePreferencesNotifications", lues);

    const corps = { ...lues.json<object>(), heuresCalmes: { debut: "23:30", fin: "07:00" } };
    const remplacees = await appeler("PUT", URL, corps);
    expect(remplacees.statusCode).toBe(200);
    verifierContrat("remplacerPreferencesNotifications", remplacees);
    expect((await appeler("GET", URL)).json()).toEqual(corps);
  });

  it("422 valeurs-invalides : des heures calmes qui ne durent rien", async () => {
    const lues = (await appeler("GET", URL)).json<object>();
    const reponse = await appeler("PUT", URL, {
      ...lues,
      heuresCalmes: { debut: "22:00", fin: "22:00" },
    });
    expect(reponse.statusCode).toBe(422);
    verifierContrat("remplacerPreferencesNotifications", reponse);
  });
});

describe("GET /v1/comptes/moi/stockage (ligne 15)", () => {
  it("200 : la jauge, vide pour un artiste sans fichier", async () => {
    const reponse = await appeler("GET", "/v1/comptes/moi/stockage");
    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      utiliseOctets: 0,
      detail: { originaux: 0, versions: 0, pochettes: 0 },
    });
    verifierContrat("lireStockage", reponse);
  });
});
