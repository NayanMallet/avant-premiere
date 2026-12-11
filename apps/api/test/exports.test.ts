import { beforeEach, describe, expect, it } from "vitest";

import { connecterArtiste, creerApi, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";

let api: Api;
let session: string;
beforeEach(async () => {
  api = await creerApi();
  ({ session } = await connecterArtiste(api));
});

const demander = (cookie = session) =>
  api.application.inject({
    method: "POST",
    url: "/v1/comptes/moi/exports",
    cookies: { session: cookie },
  });

const lire = (chemin: string, cookie: string | null = session) =>
  api.application.inject({
    method: "GET",
    url: chemin,
    ...(cookie === null ? {} : { cookies: { session: cookie } }),
  });

describe("POST /v1/comptes/moi/exports puis GET /v1/exports/{id} (lignes 17 et 18)", () => {
  it("202 avec Location, puis 200 en préparation, puis prêt avec une URL signée", async () => {
    const reponse = await demander();
    expect(reponse.statusCode).toBe(202);
    verifierContrat("demanderExport", reponse);
    const { id, statut } = reponse.json<{ id: string; statut: string }>();
    expect(statut).toBe("en_preparation");
    const chemin = reponse.headers.location;
    expect(chemin).toBe(`/v1/exports/${id}`);
    if (typeof chemin !== "string") throw new Error("Location absente");

    const enCours = await lire(chemin);
    expect(enCours.statusCode).toBe(200);
    expect(enCours.json()).toMatchObject({ statut: "en_preparation" });
    verifierContrat("lireExport", enCours);

    const [tache] = api.monde.taches.exports;
    if (tache === undefined) throw new Error("Aucune tâche publiée");
    await api.monde.casDUsage.preparerExport.executer(tache);

    const pret = await lire(chemin);
    const lu = pret.json<{ statut: string; url: string }>();
    expect(lu.statut).toBe("pret");
    expect(lu.url).toContain(id);
    verifierContrat("lireExport", pret);
  });

  it("409 export-en-cours : un second export pendant la préparation", async () => {
    await demander();
    const reponse = await demander();
    expect(reponse.statusCode).toBe(409);
    expect(problemeDe(reponse).type).toBe(TYPE("export-en-cours"));
    verifierContrat("demanderExport", reponse);
  });

  it("401 pour demander sans session ; 404 pour suivre l'export d'un autre ou sans session", async () => {
    const sansSession = await api.application.inject({
      method: "POST",
      url: "/v1/comptes/moi/exports",
    });
    expect(sansSession.statusCode).toBe(401);
    verifierContrat("demanderExport", sansSession);

    const chemin = (await demander()).headers.location;
    if (typeof chemin !== "string") throw new Error("Location absente");
    const autre = await connecterArtiste(api, "autre@example.com");
    for (const reponse of [await lire(chemin, autre.session), await lire(chemin, null)]) {
      expect(reponse.statusCode).toBe(404);
      verifierContrat("lireExport", reponse);
    }
  });
});
