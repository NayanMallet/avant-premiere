import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { etatDuSon, phraseRattachee, progression } from "@/features/ecoute/retour";

import { monterApplication, probleme } from "./outils";

import type { components } from "@avant-premiere/contract";

type SuiviPartage = components["schemas"]["SuiviPartage"];

const JETON = "Rv9fQ2vR7tLm4NaB8cWz3Q";
const MINUIT = "so_01m9fhpmnxen99ac0d589mj9z1";
const BRUME = "so_01m9fhpmnxen99ac0d589mj9z2";
const RETOUR = "so_01m9fhpmnxen99ac0d589mj9z3";
const V_MINUIT = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const V_MINUIT_2 = "v_01m9fhpmnxen99ac0qmjxvr9d8";
const V_BRUME = "v_01m9fhpmnxen99ac0qmjxvr9d7";
const V_RETOUR = "v_01m9fhpmnxen99ac0qmjxvr9d9";
const SONDAGE = "sd_01m9fhpmnxen99ac0qmjxvr9d1";
const OPTION = "o_01m9fhpmnxen99ac0qmjxvr9d1";
const INVITE = "i_01m9fhpmnxen99ac0qmjxvr9d1";

const SONS = [
  {
    id: MINUIT,
    titre: "Minuit sur la Garonne",
    dureeMs: 192_000,
    pochetteUrl: null,
    commentaires: null,
    versions: [
      { id: V_MINUIT, libelle: "Mix 1" },
      { id: V_MINUIT_2, libelle: "Mix 2" },
    ],
  },
  {
    id: BRUME,
    titre: "Brume",
    dureeMs: 238_000,
    pochetteUrl: null,
    commentaires: null,
    versions: [{ id: V_BRUME, libelle: "Mix 1" }],
  },
  {
    id: RETOUR,
    titre: "Retour",
    dureeMs: 200_000,
    pochetteUrl: null,
    commentaires: null,
    versions: [{ id: V_RETOUR, libelle: "Mix 1" }],
  },
];

const SUIVI: SuiviPartage = {
  prenom: "Chloé",
  anonyme: false,
  inviteId: INVITE,
  sons: [
    {
      sonId: MINUIT,
      reprise: { versionId: V_MINUIT, positionMs: 72_000 },
      ecouteComplete: false,
      commentaires: 1,
    },
    {
      sonId: BRUME,
      reprise: { versionId: V_BRUME, positionMs: 238_000 },
      ecouteComplete: true,
      commentaires: 0,
    },
    { sonId: RETOUR, reprise: null, ecouteComplete: false, commentaires: 0 },
  ],
  vote: { sondageId: SONDAGE, optionId: OPTION },
  dernierSonId: MINUIT,
};

function partage(suivi: SuiviPartage | null) {
  return {
    artiste: { slug: "nayan", nomScene: "Nayan" },
    cible: {
      type: "projet",
      id: "p_01m9fhpmnxen99ac0d589mj9z0",
      titre: "Avant l’aube",
      typeProjet: "ep",
      pochetteUrl: null,
      sons: SONS,
    },
    expireLe: null,
    aveugle: false,
    anonymatAutorise: true,
    liens: {
      ecouter: { href: "/v1/ecoutes", methode: "POST" },
      sondage: { href: `/v1/sondages/${SONDAGE}` },
    },
    suivi,
  };
}

const SONDAGE_LU = {
  id: SONDAGE,
  question: "Quel mix ?",
  options: [
    { id: OPTION, libelle: "Mix 1", versionId: V_MINUIT },
    { id: "o_01m9fhpmnxen99ac0qmjxvr9d2", libelle: "Mix 2", versionId: V_MINUIT_2 },
  ],
  aveugle: false,
  statut: "ouvert",
};

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function () {
    // jsdom ne lit pas de média.
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

const API = {
  [`GET /partages/${JETON}`]: () => ({ statut: 200, corps: partage(SUIVI) }),
  [`GET /sondages/${SONDAGE}`]: () => ({ statut: 200, corps: SONDAGE_LU }),
};

describe("Écran 16 : un proche qui revient sur un lien", () => {
  it("l'accueille, propose de reprendre et dit où il en est sur chaque son", async () => {
    await monterApplication(`/p/${JETON}`, API);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bon retour, Chloé" }),
    ).toBeDefined();
    const reprendre = screen.getByRole("region", { name: "Reprendre" });
    expect(within(reprendre).getByText("Mix 1 · arrêtée à 1:12 sur 3:12")).toBeDefined();
    const liste = screen.getByRole("region", { name: "Tes écoutes" });
    expect(
      await within(liste).findByText("Mix 1 · 1:12 sur 3:12 · 1 commentaire · ton vote : Mix 1"),
    ).toBeDefined();
    expect(within(liste).getByText("Écouté jusqu’au bout")).toBeDefined();
    expect(within(liste).getByText("Pas encore écouté")).toBeDefined();
  });

  it("« Reprendre » relance le dernier son là où il s'était arrêté", async () => {
    const corps: unknown[] = [];
    await monterApplication(`/p/${JETON}`, {
      ...API,
      "POST /ecoutes": async (requete) => {
        corps.push(await requete.json());
        return {
          statut: 201,
          corps: {
            id: "e_01m9fhpmnxen99ac0qmjxvr9e1",
            sonId: MINUIT,
            versionId: V_MINUIT,
            positionMs: 0,
            flux: { url: "https://stockage.test/minuit.m4a", expireLe: "2026-12-10T10:05:00Z" },
            segmentSuivant: 1,
          },
        };
      },
    });

    await fireEvent.click(
      await screen.findByRole("button", { name: "Reprendre Minuit sur la Garonne" }),
    );

    await waitFor(() => {
      expect(corps).toEqual([{ sonId: MINUIT, versionId: V_MINUIT, jetonPartage: JETON }]);
    });
    await screen.findByRole("button", { name: "Pause" });
    expect(document.querySelector("audio")?.currentTime).toBe(72);
  });

  it("« Garde tes sons » crée un compte auditeur rattaché à l'invité", async () => {
    const corps: unknown[] = [];
    await monterApplication(`/p/${JETON}`, {
      ...API,
      "POST /comptes": async (requete) => {
        corps.push(await requete.json());
        return corps.length === 1
          ? probleme("validation", 422, [{ pointer: "#/email", detail: "Adresse invalide." }])
          : { statut: 202 };
      },
    });

    const carte = await screen.findByRole("region", { name: "Garde tes sons" });
    expect(
      within(carte).getByText(/Tes 2 écoutes, ton commentaire et ton vote restent rattachés/),
    ).toBeDefined();
    await fireEvent.update(within(carte).getByLabelText("Ton e-mail"), "chloe@example.com");
    await fireEvent.click(within(carte).getByRole("button", { name: "Garder mes sons" }));
    expect(await within(carte).findByText("Adresse invalide.")).toBeDefined();
    await fireEvent.click(within(carte).getByRole("button", { name: "Garder mes sons" }));

    expect(await within(carte).findByRole("status")).toBeDefined();
    expect(corps[1]).toEqual({
      email: "chloe@example.com",
      prenom: "Chloé",
      role: "auditeur",
      jetonInvite: INVITE,
    });
  });

  it("« Voir tout le projet » ouvre l'écran 5 ; sans écoute passée, l'écran 5 s'ouvre d'emblée", async () => {
    await monterApplication(`/p/${JETON}`, API);
    await fireEvent.click(await screen.findByRole("button", { name: "Voir tout le projet" }));
    expect(await screen.findByRole("button", { name: "Tout écouter dans l’ordre" })).toBeDefined();
  });
});

describe("textes de l'écran 16", () => {
  it("accorde la phrase de « Garde tes sons »", () => {
    const une = {
      ...SUIVI,
      vote: null,
      sons: [
        {
          sonId: MINUIT,
          reprise: { versionId: V_MINUIT, positionMs: 1000 },
          ecouteComplete: false,
          commentaires: 1,
        },
      ],
    };
    expect(phraseRattachee(une)).toBe(
      "Ton écoute et ton commentaire restent rattachés à toi, même sur un autre téléphone.",
    );
    const seule = { ...une, sons: une.sons.map((son) => ({ ...son, commentaires: 0 })) };
    expect(phraseRattachee(seule)).toBe(
      "Ton écoute reste rattachée à toi, même sur un autre téléphone.",
    );
  });

  it("décrit un son à une seule version sans libellé, et borne la progression", () => {
    const [, son] = SONS;
    if (son === undefined) throw new Error("Son absent.");
    const suivi = {
      sonId: BRUME,
      reprise: { versionId: V_BRUME, positionMs: 48_000 },
      ecouteComplete: false,
      commentaires: 2,
    };
    expect(etatDuSon(son, suivi, undefined)).toBe("0:48 sur 3:58 · 2 commentaires");
    expect(progression(300_000, 200_000)).toBe("100%");
  });
});
