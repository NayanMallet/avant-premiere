import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { monterApplication } from "./outils";

import type { components } from "@avant-premiere/contract";

const JETON = "Pr9fQ2vR7tLm4NaB8cWz3Q";
const ID_PROJET = "p_01m9fhpmnxen99ac0d589mj9z0";
const MINUIT = "so_01m9fhpmnxen99ac0d589mj9z1";
const BRUME = "so_01m9fhpmnxen99ac0d589mj9z2";
const V_MINUIT = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const V_BRUME = "v_01m9fhpmnxen99ac0qmjxvr9d7";

const PARTAGE = {
  artiste: { slug: "nayan", nomScene: "Nayan" },
  cible: {
    type: "projet",
    id: ID_PROJET,
    titre: "Avant l’aube",
    typeProjet: "ep",
    sons: [
      {
        id: MINUIT,
        titre: "Minuit",
        dureeMs: 192_000,
        versions: [{ id: V_MINUIT, libelle: "Mix 1" }],
        pochetteUrl: null,
        commentaires: 6,
      },
      {
        id: BRUME,
        titre: "Brume",
        dureeMs: 238_000,
        versions: [{ id: V_BRUME, libelle: "Mix 1" }],
        pochetteUrl: null,
        commentaires: 0,
      },
    ],
  },
  expireLe: null,
  aveugle: false,
  anonymatAutorise: true,
  commentairesAutorises: true,
  liens: {
    ecouter: { href: "/v1/ecoutes", methode: "POST" },
    commentaires: { href: "/v1/sons/{sonId}/commentaires" },
  },
  sondage: null,
  suivi: null,
};

function ecoute(sonId: string, versionId: string): components["schemas"]["Ecoute"] {
  return {
    id: `e_01m9fhpmnxen99ac0qmjxvr9e${sonId === MINUIT ? "1" : "2"}`,
    sonId,
    versionId,
    positionMs: 0,
    flux: { url: `https://stockage.test/${versionId}.m4a`, expireLe: "2026-12-10T10:05:00Z" },
    segmentSuivant: 1,
  };
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    this.dispatchEvent(new Event("pause"));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("Écran 5 : un projet partagé", () => {
  it("liste les sons dans l'ordre puis les enchaîne avec « Tout écouter »", async () => {
    const ouverts: string[] = [];
    await monterApplication(`/p/${JETON}`, {
      [`GET /partages/${JETON}`]: () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": async (requete) => {
        const { sonId, versionId } = (await requete.json()) as { sonId: string; versionId: string };
        ouverts.push(sonId);
        return { statut: 201, corps: ecoute(sonId, versionId) };
      },
    });

    expect(await screen.findByRole("heading", { level: 1, name: "Avant l’aube" })).toBeDefined();
    expect(screen.getByText(/· 2 inédits · 7 min/u)).toBeDefined();
    expect(screen.getByRole("link", { name: "Nayan" }).getAttribute("href")).toBe("/a/nayan");
    const liste = screen.getByRole("list");
    expect(
      within(liste)
        .getAllByRole("button")
        .map((bouton) => bouton.textContent),
    ).toEqual([
      expect.stringMatching(/1.*Écouter Minuit.*3:12/su),
      expect.stringMatching(/2.*Écouter Brume.*3:58/su),
    ]);

    await fireEvent.click(screen.getByRole("button", { name: "Tout écouter dans l’ordre" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Minuit" })).toBeDefined();
    await waitFor(() => {
      expect(ouverts).toEqual([MINUIT]);
    });
    expect(within(liste).getByRole("button", { current: true }).textContent).toMatch(/Minuit/u);

    document.querySelector("audio")?.dispatchEvent(new Event("ended"));
    expect(await screen.findByRole("heading", { level: 2, name: "Brume" })).toBeDefined();
    await waitFor(() => {
      expect(ouverts).toEqual([MINUIT, BRUME]);
    });
  });

  it("ouvre le son choisi dans la liste, sans enchaîner le suivant", async () => {
    const ouverts: string[] = [];
    await monterApplication(`/p/${JETON}`, {
      [`GET /partages/${JETON}`]: () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": async (requete) => {
        const { sonId, versionId } = (await requete.json()) as { sonId: string; versionId: string };
        ouverts.push(sonId);
        return { statut: 201, corps: ecoute(sonId, versionId) };
      },
    });

    await fireEvent.click(await screen.findByRole("button", { name: /Écouter Brume/u }));
    expect(await screen.findByRole("heading", { level: 2, name: "Brume" })).toBeDefined();
    await waitFor(() => {
      expect(ouverts).toEqual([BRUME]);
    });
    document.querySelector("audio")?.dispatchEvent(new Event("ended"));
    expect(screen.getByRole("heading", { level: 2, name: "Brume" })).toBeDefined();
  });

  it("montre les commentaires de chaque son, la carte du sondage et « Changer »", async () => {
    let identite: unknown;
    await monterApplication(`/p/${JETON}`, {
      [`GET /partages/${JETON}`]: () => ({
        statut: 200,
        corps: {
          ...PARTAGE,
          sondage: {
            id: "sd_01m9fhpmnxen99ac0qmjxvr9f1",
            question: "Quel mix pour Minuit ?",
            statut: "ouvert",
            clotureLe: "2026-12-15T22:59:00Z",
          },
          suivi: {
            prenom: "Léa",
            anonyme: false,
            inviteId: null,
            sons: [],
            vote: null,
            dernierSonId: null,
          },
        },
      }),
      "PATCH /invites/moi": async (requete) => {
        identite = await requete.json();
        return {
          statut: 200,
          corps: { id: "i_01m9fhpmnxen99ac0qmjxvr9d1", prenom: null, anonyme: true },
        };
      },
    });

    expect(await screen.findByText("3:12 · 6 commentaires")).toBeDefined();
    expect(screen.getByText("3:58 · aucun commentaire")).toBeDefined();
    const carte = screen.getByRole("button", { name: /Quel mix pour Minuit/u });
    expect(within(carte).getByText("Sondage · ouvert jusqu’au 15 déc.")).toBeDefined();

    const bandeau = screen.getByRole("region", { name: "Comment l’artiste te voit" });
    expect(within(bandeau).getByText("sous ton prénom")).toBeDefined();
    await fireEvent.click(
      within(bandeau).getByRole("button", { name: "Changer comment l’artiste te voit" }),
    );
    await fireEvent.click(within(bandeau).getByRole("radio", { name: "En anonyme" }));
    await fireEvent.click(within(bandeau).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(identite).toEqual({ anonyme: true });
    });
    expect(await within(bandeau).findByText("en anonyme")).toBeDefined();
  });
});
