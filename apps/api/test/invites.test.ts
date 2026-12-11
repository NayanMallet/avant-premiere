import { INVITES_MAX_PAR_HEURE } from "@avant-premiere/core";
import { JETON_PARTAGE_TEST } from "@avant-premiere/core/fakes";
import { beforeEach, describe, expect, it } from "vitest";

import { cookie, creerApi, enteteCookie, problemeDe, TYPE, verifierContrat } from "./outils.js";

import type { Api } from "./outils.js";
import type { IdPartage } from "@avant-premiere/core";

const HIER = new Date("2026-12-10T09:00:00.000Z");

let api: Api;
beforeEach(async () => {
  api = await creerApi();
});

function devenirInvite(corps: object, cookies: Record<string, string> = {}) {
  return api.application.inject({ method: "POST", url: "/v1/invites", cookies, payload: corps });
}

describe("POST /v1/invites (ligne 21)", () => {
  it("201 : crée l'invité et pose le jeton d'appareil en cookie", async () => {
    api.monde.partage();

    const reponse = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST });

    expect(reponse.statusCode).toBe(201);
    expect(reponse.json()).toMatchObject({
      prenom: null,
      anonyme: null,
      partage: { jeton: JETON_PARTAGE_TEST },
    });
    expect(enteteCookie(reponse, "invite")).toContain("HttpOnly");
    verifierContrat("creerInvite", reponse);
  });

  it("201 : un appareil déjà reconnu garde son identité", async () => {
    api.monde.partage();
    const premiere = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST });
    const invite = cookie(premiere, "invite") ?? "";

    const seconde = await devenirInvite(
      { jetonPartage: JETON_PARTAGE_TEST, prenom: "Chloé" },
      { invite },
    );

    expect(seconde.statusCode).toBe(201);
    expect(seconde.json<{ id: string }>().id).toBe(premiere.json<{ id: string }>().id);
    expect(cookie(seconde, "invite")).toBeUndefined();
  });

  it("429 : trop de nouveaux invités sur ce lien en une heure (OWASP API6)", async () => {
    api.monde.partage();
    const partage = await api.monde.depots.partages.trouverParEmpreinte(
      api.monde.jetons.empreinte(JETON_PARTAGE_TEST),
    );
    const partageId = partage?.id ?? ("" as IdPartage);
    for (let index = 0; index < INVITES_MAX_PAR_HEURE; index += 1) {
      await api.monde.depots.invites.ajouter({
        id: `i_${String(index)}`,
        empreinteJeton: `appareil-${String(index)}`,
        partageId,
        prenom: null,
        anonyme: null,
        compteId: null,
        creeLe: api.monde.horloge.maintenant(),
      });
    }

    const reponse = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST });

    expect(reponse.statusCode).toBe(429);
    expect(reponse.headers["retry-after"]).toBe("900");
    expect(problemeDe(reponse).type).toBe(TYPE("trop-de-requetes"));
    verifierContrat("creerInvite", reponse);
  });

  it("404 partage-inconnu", async () => {
    const reponse = await devenirInvite({ jetonPartage: "AAAAAAAAAAAAAAAAAAAAAA" });

    expect(reponse.statusCode).toBe(404);
    expect(problemeDe(reponse).type).toBe(TYPE("partage-inconnu"));
    verifierContrat("creerInvite", reponse);
  });

  it("410 partage-expire : ne révèle que le nom de l'artiste (R10)", async () => {
    api.monde.partage({ expireLe: HIER, nomSceneArtiste: "Nayan" });

    const reponse = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST });

    expect(reponse.statusCode).toBe(410);
    expect(reponse.json()).toMatchObject({
      type: TYPE("partage-expire"),
      artiste: { nomScene: "Nayan" },
    });
    verifierContrat("creerInvite", reponse);
  });

  it("410 partage-revoque (R10)", async () => {
    api.monde.partage({ revoqueLe: HIER });

    const reponse = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST });

    expect(reponse.statusCode).toBe(410);
    expect(problemeDe(reponse).type).toBe(TYPE("partage-revoque"));
    verifierContrat("creerInvite", reponse);
  });

  it("422 valeurs-invalides : jeton trop court, ou anonymat refusé par le partage (R15)", async () => {
    api.monde.partage({ anonymatAutorise: false });

    const court = await devenirInvite({ jetonPartage: "court" });
    const anonyme = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST, anonyme: true });

    expect(court.statusCode).toBe(422);
    expect(anonyme.statusCode).toBe(422);
    expect(anonyme.json()).toMatchObject({ errors: [{ pointer: "#/anonyme" }] });
    verifierContrat("creerInvite", court);
    verifierContrat("creerInvite", anonyme);
  });
});

describe("PATCH /v1/invites/moi (ligne 22)", () => {
  async function invite(anonymatAutorise = true): Promise<string> {
    api.monde.partage({ anonymatAutorise });
    return cookie(await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST }), "invite") ?? "";
  }

  it("200 : enregistre le prénom", async () => {
    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/invites/moi",
      cookies: { invite: await invite() },
      payload: { prenom: "Chloé", anonyme: false },
    });

    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toEqual(expect.objectContaining({ prenom: "Chloé", anonyme: false }));
    verifierContrat("modifierMonInvite", reponse);
  });

  it("403 anonymat-non-autorise (R15)", async () => {
    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/invites/moi",
      cookies: { invite: await invite(false) },
      payload: { anonyme: true },
    });

    expect(reponse.statusCode).toBe(403);
    expect(problemeDe(reponse).type).toBe(TYPE("anonymat-non-autorise"));
    verifierContrat("modifierMonInvite", reponse);
  });

  it("401 non-authentifie : sans jeton d'invité", async () => {
    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/invites/moi",
      payload: { prenom: "X" },
    });

    expect(reponse.statusCode).toBe(401);
    verifierContrat("modifierMonInvite", reponse);
  });

  it("422 valeurs-invalides : prénom vide", async () => {
    const reponse = await api.application.inject({
      method: "PATCH",
      url: "/v1/invites/moi",
      cookies: { invite: await invite() },
      payload: { prenom: "" },
    });

    expect(reponse.statusCode).toBe(422);
    verifierContrat("modifierMonInvite", reponse);
  });
});

describe("garder ses sons en créant un compte (« Garde tes sons »)", () => {
  it("rattache l'invité du cookie quand jetonInvite est le sien", async () => {
    api.monde.partage();
    const creation = await devenirInvite({ jetonPartage: JETON_PARTAGE_TEST });
    const { id } = creation.json<{ id: `i_${string}` }>();

    const reponse = await api.application.inject({
      method: "POST",
      url: "/v1/comptes",
      cookies: { invite: cookie(creation, "invite") ?? "" },
      payload: { email: "chloe@example.com", prenom: "Chloé", role: "auditeur", jetonInvite: id },
    });

    expect(reponse.statusCode).toBe(202);
    expect(api.monde.depots.invites.lignes.get(id)?.compteId).toBe(
      reponse.json<{ id: string }>().id,
    );
  });
});
