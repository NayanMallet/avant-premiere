import { MOT_DE_PASSE_TEST } from "@avant-premiere/core/fakes";
import { beforeEach, describe, expect, it } from "vitest";

import { connecterArtiste, creerApi, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";

let api: Api;
let session: string;
beforeEach(async () => {
  api = await creerApi();
  ({ session } = await connecterArtiste(api));
});

const NOUVEAU = "une autre phrase de passe";

function changerMotDePasse(corps: object) {
  return api.application.inject({
    method: "PUT",
    url: "/v1/comptes/moi/mot-de-passe",
    cookies: { session },
    payload: corps,
  });
}

describe("PUT /v1/comptes/moi/mot-de-passe (ligne 8)", () => {
  it("204 : le nouveau mot de passe ouvre une session, l'ancien non", async () => {
    const reponse = await changerMotDePasse({ ancien: MOT_DE_PASSE_TEST, nouveau: NOUVEAU });
    expect(reponse.statusCode).toBe(204);
    verifierContrat("changerMotDePasse", reponse);

    const connexion = (motDePasse: string) =>
      api.application.inject({
        method: "POST",
        url: "/v1/sessions",
        payload: { email: "nayan@example.com", motDePasse },
      });
    expect((await connexion(NOUVEAU)).statusCode).toBe(201);
    expect((await connexion(MOT_DE_PASSE_TEST)).statusCode).toBe(401);
  });

  it("422 mot-de-passe-incorrect : un mauvais ancien mot de passe", async () => {
    const reponse = await changerMotDePasse({ ancien: "pas le bon du tout", nouveau: NOUVEAU });
    expect(reponse.statusCode).toBe(422);
    expect(problemeDe(reponse).type).toBe(TYPE("mot-de-passe-incorrect"));
    verifierContrat("changerMotDePasse", reponse);
  });

  it("422 valeurs-invalides : un nouveau mot de passe trop court", async () => {
    const reponse = await changerMotDePasse({ ancien: MOT_DE_PASSE_TEST, nouveau: "court" });
    expect(reponse.statusCode).toBe(422);
    verifierContrat("changerMotDePasse", reponse);
  });
});

describe("POST /v1/comptes/moi/email puis /v1/confirmations-email/{jeton} (lignes 9 et 10)", () => {
  it("202 puis 204 : l'adresse change à l'ouverture du lien, une seule fois", async () => {
    const demande = await api.application.inject({
      method: "POST",
      url: "/v1/comptes/moi/email",
      cookies: { session },
      payload: { nouvelEmail: "neuve@example.com" },
    });
    expect(demande.statusCode).toBe(202);
    verifierContrat("changerEmail", demande);

    const url = api.monde.messagerie.confirmationsEmail.at(-1)?.url ?? "";
    const jeton = url.slice(url.lastIndexOf("/") + 1);
    const confirmer = () =>
      api.application.inject({ method: "POST", url: `/v1/confirmations-email/${jeton}` });
    const confirmation = await confirmer();
    expect(confirmation.statusCode).toBe(204);
    verifierContrat("confirmerEmail", confirmation);

    const moi = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session },
    });
    expect(moi.json()).toMatchObject({ email: "neuve@example.com" });

    const deuxieme = await confirmer();
    expect(deuxieme.statusCode).toBe(410);
    verifierContrat("confirmerEmail", deuxieme);
  });

  it("409 : une adresse déjà prise", async () => {
    await connecterArtiste(api, "prise@example.com");
    const reponse = await api.application.inject({
      method: "POST",
      url: "/v1/comptes/moi/email",
      cookies: { session },
      payload: { nouvelEmail: "prise@example.com" },
    });
    expect(reponse.statusCode).toBe(409);
    verifierContrat("changerEmail", reponse);
  });

  it("404 : un jeton inconnu", async () => {
    const reponse = await api.application.inject({
      method: "POST",
      url: `/v1/confirmations-email/${"a".repeat(43)}`,
    });
    expect(reponse.statusCode).toBe(404);
    verifierContrat("confirmerEmail", reponse);
  });
});

describe("GET /v1/comptes/moi/bibliotheque (ligne 16)", () => {
  it("200 : les sons écoutés, avec la reprise", async () => {
    const { compte } = await connecterArtiste(api, "autre@example.com");
    const { son, principale } = await api.monde.son(compte);
    const moi = [...api.monde.depots.comptes.lignes.values()].find(
      (ligne) => ligne.email === "nayan@example.com",
    );
    api.monde.depots.ecoutes.lignes.set("e_00000000000000000000000001", {
      id: "e_00000000000000000000000001",
      sonId: son.id,
      versionId: principale.id,
      partageId: "pa_00000000000000000000000000",
      compteId: moi?.id ?? null,
      inviteId: null,
      positionMs: 72_000,
      segmentSuivant: 1,
      ouverteLe: api.monde.horloge.maintenant(),
    });

    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi/bibliotheque?tri=ajouteLe&limit=5",
      cookies: { session },
    });
    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({
      elements: [{ sonId: son.id, reprise: { positionMs: 72_000 } }],
      pagination: { page: 1, limit: 5, total: 1 },
    });
    verifierContrat("lireBibliotheque", reponse);
  });

  it("401 : sans session", async () => {
    const reponse = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi/bibliotheque",
    });
    expect(reponse.statusCode).toBe(401);
    verifierContrat("lireBibliotheque", reponse);
  });
});

describe("/v1/comptes/moi/suppression (lignes 19 et 20, R17)", () => {
  const demander = (confirmation: string) =>
    api.application.inject({
      method: "POST",
      url: "/v1/comptes/moi/suppression",
      cookies: { session },
      payload: { confirmation },
    });
  const annuler = () =>
    api.application.inject({
      method: "DELETE",
      url: "/v1/comptes/moi/suppression",
      cookies: { session },
    });

  it("202 puis 409, puis 204 à l'annulation et 404 ensuite", async () => {
    const demande = await demander("SUPPRIMER");
    expect(demande.statusCode).toBe(202);
    verifierContrat("demanderSuppressionCompte", demande);
    const { demandeeLe, effectiveLe } = demande.json<{ demandeeLe: string; effectiveLe: string }>();
    expect(Date.parse(effectiveLe) - Date.parse(demandeeLe)).toBe(30 * 86_400_000);

    const moi = await api.application.inject({
      method: "GET",
      url: "/v1/comptes/moi",
      cookies: { session },
    });
    expect(moi.json()).toMatchObject({ suppressionPrevueLe: effectiveLe });

    const encore = await demander("SUPPRIMER");
    expect(encore.statusCode).toBe(409);
    verifierContrat("demanderSuppressionCompte", encore);

    const annulee = await annuler();
    expect(annulee.statusCode).toBe(204);
    verifierContrat("annulerSuppressionCompte", annulee);
    const rien = await annuler();
    expect(rien.statusCode).toBe(404);
    verifierContrat("annulerSuppressionCompte", rien);
  });

  it("422 : sans le mot SUPPRIMER", async () => {
    const reponse = await demander("supprimer");
    expect(reponse.statusCode).toBe(422);
    verifierContrat("demanderSuppressionCompte", reponse);
  });
});
