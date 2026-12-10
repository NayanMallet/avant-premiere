import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { monterApplication, probleme } from "./outils";

import type { ApiSimulee } from "./outils";

const JETON = "Xk9fQ2vR7tLm4NaB8cWz3Q";
const ID_SON = "so_01m9fhpmnxen99ac0d589mj9z0";
const MIX1 = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const MIX2 = "v_01m9fhpmnxen99ac0qmjxvr9d7";
const ID_SONDAGE = "sd_01m9fhpmnxen99ac0qmjxvr9f1";
const OPTION_A = "op_01m9fhpmnxen99ac0qmjxvr9f2";
const OPTION_B = "op_01m9fhpmnxen99ac0qmjxvr9f3";

function partage(liens: Record<string, { href: string }>) {
  return {
    artiste: { slug: "nayan", nomScene: "Nayan" },
    cible: {
      type: "son",
      id: ID_SON,
      titre: "Minuit sur la Garonne",
      dureeMs: 192_000,
      versions: [
        { id: MIX1, libelle: "Mix 1 · basse ronde" },
        { id: MIX2, libelle: "Mix 2 · voix en avant" },
      ],
    },
    expireLe: null,
    aveugle: true,
    anonymatAutorise: true,
    commentairesAutorises: true,
    liens: { ecouter: { href: "/v1/ecoutes", methode: "POST" }, ...liens },
  };
}

const AVEC_COMMENTAIRES = partage({ commentaires: { href: `/v1/sons/${ID_SON}/commentaires` } });
const AVEC_SONDAGE = partage({ sondage: { href: `/v1/sondages/${ID_SONDAGE}` } });

const INVITE_NEUF = { id: "i_01", prenom: null, anonyme: null };

const COMMENTAIRE = {
  id: "c_01",
  versionId: MIX2,
  auteur: { prenom: "Tom", anonyme: false },
  positionMs: 72_000,
  texte: "Le refrain ici, frissons.",
};

function sondage(liens: Record<string, { href: string; methode?: string }>) {
  return {
    id: ID_SONDAGE,
    question: "Quel mix préfères-tu ?",
    aveugle: false,
    statut: "ouvert",
    clotureLe: null,
    resultatsVisibles: "apres_vote",
    options: [
      { id: OPTION_A, libelle: "Mix 1", versionId: MIX1 },
      { id: OPTION_B, libelle: "Mix 2", versionId: MIX2 },
    ],
    liens: { self: { href: `/v1/sondages/${ID_SONDAGE}` }, ...liens },
  };
}

function ouvrir(corpsPartage: unknown, api: ApiSimulee) {
  return monterApplication(`/p/${JETON}`, {
    [`GET /partages/${JETON}`]: () => ({ statut: 200, corps: corpsPartage }),
    "POST /invites": () => ({ statut: 201, corps: INVITE_NEUF }),
    ...api,
  });
}

describe("Écran 1 : ton avis et les commentaires horodatés", () => {
  it("cache les commentaires des autres tant qu'on n'a rien dit, puis les montre (R4)", async () => {
    const envois: string[] = [];
    let commente = false;
    await ouvrir(AVEC_COMMENTAIRES, {
      [`GET /sons/${ID_SON}/commentaires`]: () => ({
        statut: 200,
        corps: commente
          ? { elements: [COMMENTAIRE], visiblesApresTonAvis: false, pagination: { limit: 100 } }
          : { elements: [], visiblesApresTonAvis: true, pagination: { limit: 100 } },
      }),
      "PATCH /invites/moi": async (requete) => {
        envois.push(`invite ${JSON.stringify(await requete.json())}`);
        return { statut: 200, corps: { id: "i_01", prenom: "Léa", anonyme: false } };
      },
      [`POST /sons/${ID_SON}/commentaires`]: async (requete) => {
        envois.push(`commentaire ${JSON.stringify(await requete.json())}`);
        commente = true;
        return { statut: 201, corps: { ...COMMENTAIRE, id: "c_02" } };
      },
    });

    expect(
      await screen.findByText(/apparaîtront ici dès que tu auras commenté ou voté/u),
    ).toBeDefined();
    const prenom = screen.getByRole("radio", { name: "Sous ton prénom" });
    expect(prenom).toHaveProperty("checked", false);
    expect(screen.getByRole("radio", { name: "En anonyme" })).toHaveProperty("checked", false);

    await fireEvent.update(screen.getByRole("textbox", { name: /Commentaire à/u }), "Frissons");
    await fireEvent.click(screen.getByRole("button", { name: "Publier le commentaire" }));
    expect(await screen.findByText("Choisis comment apparaître auprès de Nayan.")).toBeDefined();
    expect(envois).toEqual([]);

    await fireEvent.click(prenom);
    await fireEvent.update(screen.getByRole("textbox", { name: "Ton prénom" }), "Léa");
    await fireEvent.click(screen.getByRole("button", { name: "Publier le commentaire" }));

    const liste = await screen.findByRole("list", { name: "Commentaires horodatés" });
    expect(within(liste).getByText("Le refrain ici, frissons.")).toBeDefined();
    expect(within(liste).getByText("Mix 2")).toBeDefined();
    expect(within(liste).getByRole("button", { name: "Écouter à 1 min 12 s" })).toBeDefined();
    expect(envois).toEqual([
      'invite {"prenom":"Léa","anonyme":false}',
      `commentaire {"positionMs":0,"versionId":"${MIX1}","texte":"Frissons"}`,
    ]);
  });

  it("garde le choix déjà fait sur cet appareil, sans le renvoyer", async () => {
    const envois: string[] = [];
    await ouvrir(AVEC_COMMENTAIRES, {
      "POST /invites": () => ({ statut: 201, corps: { id: "i_01", prenom: null, anonyme: true } }),
      [`GET /sons/${ID_SON}/commentaires`]: () => ({
        statut: 200,
        corps: { elements: [], visiblesApresTonAvis: false, pagination: { limit: 100 } },
      }),
      [`POST /sons/${ID_SON}/commentaires`]: () => {
        envois.push("commentaire");
        return { statut: 201, corps: COMMENTAIRE };
      },
    });

    expect(await screen.findByRole("radio", { name: "En anonyme" })).toHaveProperty(
      "checked",
      true,
    );
    expect(await screen.findByText(/Le premier sera peut-être le tien/u)).toBeDefined();
    await fireEvent.update(screen.getByRole("textbox", { name: /Commentaire à/u }), "Top");
    await fireEvent.click(screen.getByRole("button", { name: "Publier le commentaire" }));
    await waitFor(() => {
      expect(envois).toEqual(["commentaire"]);
    });
  });

  it("dit pourquoi un commentaire est refusé", async () => {
    await ouvrir(AVEC_COMMENTAIRES, {
      "POST /invites": () => ({
        statut: 201,
        corps: { id: "i_01", prenom: "Léa", anonyme: false },
      }),
      [`GET /sons/${ID_SON}/commentaires`]: () => ({
        statut: 200,
        corps: { elements: [], visiblesApresTonAvis: true, pagination: { limit: 100 } },
      }),
      [`POST /sons/${ID_SON}/commentaires`]: () => probleme("commentaires-desactives", 403),
    });

    await fireEvent.update(
      await screen.findByRole("textbox", { name: /Commentaire à/u }),
      "Frissons",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Publier le commentaire" }));
    expect(await screen.findByText("Détail commentaires-desactives.")).toBeDefined();
  });

  it("ne crée aucun invité quand le lien n'ouvre ni commentaires ni sondage", async () => {
    let invites = 0;
    await ouvrir(partage({}), {
      "POST /invites": () => {
        invites += 1;
        return { statut: 201, corps: INVITE_NEUF };
      },
    });

    await screen.findByRole("heading", { level: 1, name: "Minuit sur la Garonne" });
    expect(screen.queryByRole("heading", { name: "Ton avis" })).toBeNull();
    expect(invites).toBe(0);
  });
});

describe("Écran 1 : le sondage de l'artiste", () => {
  it("vote, montre les résultats après le vote, puis permet de changer d'avis (R1)", async () => {
    const envois: string[] = [];
    let vote = false;
    await ouvrir(AVEC_SONDAGE, {
      [`GET /sondages/${ID_SONDAGE}`]: () => ({
        statut: 200,
        corps: vote
          ? sondage({
              changerVote: { href: "/v1/x", methode: "PUT" },
              resultats: { href: "/v1/x" },
            })
          : sondage({ voter: { href: "/v1/x", methode: "POST" } }),
      }),
      [`POST /sondages/${ID_SONDAGE}/votes`]: async (requete) => {
        envois.push(`vote ${JSON.stringify(await requete.json())}`);
        vote = true;
        return {
          statut: 201,
          corps: { sondageId: ID_SONDAGE, optionId: OPTION_B, voteLe: "2026-12-10T10:00:00Z" },
        };
      },
      [`PUT /sondages/${ID_SONDAGE}/votes/moi`]: async (requete) => {
        envois.push(`changement ${JSON.stringify(await requete.json())}`);
        return {
          statut: 200,
          corps: { sondageId: ID_SONDAGE, optionId: OPTION_A, voteLe: "2026-12-10T10:01:00Z" },
        };
      },
      [`GET /sondages/${ID_SONDAGE}/resultats`]: () => ({
        statut: 200,
        corps: {
          sondageId: ID_SONDAGE,
          statut: "ouvert",
          votants: 3,
          options: [
            { id: OPTION_A, libelle: "Mix 1", votes: 1 },
            { id: OPTION_B, libelle: "Mix 2", votes: 2 },
          ],
        },
      }),
    });

    expect(await screen.findByRole("heading", { name: "Quel mix préfères-tu ?" })).toBeDefined();
    expect(screen.getByText("Sondage de Nayan")).toBeDefined();
    await fireEvent.click(screen.getByRole("button", { name: "Voter pour Mix 2" }));

    expect(await screen.findByText("67 %")).toBeDefined();
    expect(screen.getByText("33 %")).toBeDefined();
    expect(screen.getByText(/3 votes/u)).toBeDefined();

    await fireEvent.click(screen.getByRole("button", { name: "Changer mon vote" }));
    await fireEvent.click(await screen.findByRole("button", { name: "Voter pour Mix 1" }));
    await waitFor(() => {
      expect(envois).toEqual([
        `vote {"optionId":"${OPTION_B}"}`,
        `changement {"optionId":"${OPTION_A}"}`,
      ]);
    });
  });

  it("dit seulement que le vote est enregistré quand l'artiste garde les résultats", async () => {
    let vote = false;
    await ouvrir(AVEC_SONDAGE, {
      [`GET /sondages/${ID_SONDAGE}`]: () => ({
        statut: 200,
        corps: vote
          ? sondage({ changerVote: { href: "/v1/x", methode: "PUT" } })
          : sondage({ voter: { href: "/v1/x", methode: "POST" } }),
      }),
      [`POST /sondages/${ID_SONDAGE}/votes`]: () => {
        vote = true;
        return {
          statut: 201,
          corps: { sondageId: ID_SONDAGE, optionId: OPTION_A, voteLe: "2026-12-10T10:00:00Z" },
        };
      },
    });

    await fireEvent.click(await screen.findByRole("button", { name: "Voter pour Mix 1" }));
    expect(await screen.findByText("Vote enregistré. Nayan verra les résultats.")).toBeDefined();
    expect(screen.queryByText(/%/u)).toBeNull();
  });
});
