import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication } from "./outils";

import type { ApiSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

type Projet = components["schemas"]["Projet"];
type SonDuProjet = components["schemas"]["SonDuProjet"];

const ID_PROJET = "p_01m9fhpmnxen99ac0d589mj9z0";
const MINUIT = "so_01m9fhpmnxen99ac0d589mj9z1";
const BRUME = "so_01m9fhpmnxen99ac0d589mj9z2";

const PROJET: Projet = {
  id: ID_PROJET,
  titre: "Avant l’aube",
  type: "ep",
  sortiePrevueLe: "2027-03-27",
  genre: null,
  description: null,
  visibilite: "privee",
  placesVisees: 4,
  pochetteUrl: null,
  valide: false,
  tracklist: [MINUIT],
  creeLe: "2026-12-10T08:00:00Z",
};

function ligne(sonId: string, titre: string, decision: SonDuProjet["decision"], position: number) {
  return {
    position,
    sonId,
    titre,
    decision,
    ecoutes: 12,
    tauxEcouteComplete: 0.82,
    reecoutes: 3,
    votes: 2,
    pochetteUrl: null,
  };
}

function api(etat: { projet: Projet; sons: SonDuProjet[] }, surcharges: ApiSimulee = {}) {
  return {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    "GET /projets": () => ({
      statut: 200,
      corps: {
        elements: [
          {
            id: ID_PROJET,
            type: "ep",
            titre: "Avant l’aube",
            sons: 2,
            placesVisees: 4,
            valide: false,
            pochetteUrl: null,
          },
        ],
        pagination: { page: 1, limit: 50, total: 1 },
      },
    }),
    [`GET /projets/${ID_PROJET}`]: () => ({ statut: 200, corps: etat.projet }),
    [`GET /projets/${ID_PROJET}/sons`]: () => ({ statut: 200, corps: { elements: etat.sons } }),
    [`GET /projets/${ID_PROJET}/statistiques`]: () => ({
      statut: 200,
      corps: {
        projetId: ID_PROJET,
        ecoutes: 24,
        auditeurs: 3,
        auditeursAnonymes: 1,
        tauxEcouteComplete: 0.82,
        votes: 4,
      },
    }),
    [`GET /projets/${ID_PROJET}/classement`]: () => ({
      statut: 200,
      corps: {
        projetId: ID_PROJET,
        critere: "global",
        calculeLe: "2026-12-10T08:00:00Z",
        elements: etat.sons
          .filter((son) => son.decision !== "ecarte")
          .map((son, index) => ({
            rang: index + 1,
            sonId: son.sonId,
            score: 80 - index,
            tauxEcouteComplete: son.tauxEcouteComplete,
            reecoutes: son.reecoutes,
            votes: son.votes,
          })),
      },
    }),
    "GET /sons": () => ({
      statut: 200,
      corps: {
        elements: [
          {
            id: MINUIT,
            titre: "Minuit",
            statut: "pret",
            visibilite: "privee",
            dureeMs: 1,
            versions: 1,
            creeLe: "2026-12-01T08:00:00Z",
            pochetteUrl: null,
            apercu: {
              projet: null,
              formeOndeUrl: null,
              pic: null,
              ecoutes: 0,
              commentaires: 0,
              tauxEcouteComplete: null,
            },
          },
          {
            id: BRUME,
            titre: "Brume",
            statut: "pret",
            visibilite: "privee",
            dureeMs: 1,
            versions: 1,
            creeLe: "2026-12-01T08:00:00Z",
            pochetteUrl: null,
            apercu: {
              projet: null,
              formeOndeUrl: null,
              pic: null,
              ecoutes: 0,
              commentaires: 0,
              tauxEcouteComplete: null,
            },
          },
        ],
        pagination: { page: 1, limit: 50, total: 2 },
      },
    }),
    ...surcharges,
  } satisfies ApiSimulee;
}

describe("Écran 2 : le tableau de bord d'un projet", () => {
  it("montre les chiffres, prévient sous 5 proches (R21) et retient un son", async () => {
    const etat = {
      projet: PROJET,
      sons: [ligne(MINUIT, "Minuit", "retenu", 1), ligne(BRUME, "Brume", "candidat", 2)],
    };
    const envoyes: unknown[] = [];
    await monterApplication(
      `/projets/${ID_PROJET}`,
      api(etat, {
        [`PUT /projets/${ID_PROJET}/sons`]: async (requete) => {
          envoyes.push(await requete.json());
          etat.sons = [ligne(MINUIT, "Minuit", "retenu", 1), ligne(BRUME, "Brume", "retenu", 2)];
          etat.projet = { ...PROJET, tracklist: [MINUIT, BRUME] };
          return { statut: 200, corps: { elements: etat.sons } };
        },
      }),
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Avant l’aube" })).toBeDefined();
    expect(screen.getByText(/2 candidats pour 4 places/u)).toBeDefined();
    expect(await screen.findByText("Pas encore assez d’écoutes pour conclure.")).toBeDefined();
    const tableau = await screen.findByRole("table");
    await waitFor(() => {
      expect(within(tableau).getAllByRole("row")).toHaveLength(3);
    });

    await fireEvent.update(
      await screen.findByRole("combobox", { name: "Décision pour Brume" }),
      "retenu",
    );
    await waitFor(() => {
      expect(envoyes).toEqual([
        {
          sons: [
            { sonId: MINUIT, decision: "retenu" },
            { sonId: BRUME, decision: "retenu" },
          ],
        },
      ]);
    });
    const tracklist = await screen.findByRole("region", { name: /Tracklist/u });
    await waitFor(() => {
      expect(
        within(within(tracklist).getByRole("list", { name: "Ordre de la tracklist" })).getAllByRole(
          "button",
          { name: /^Retirer/u },
        ),
      ).toHaveLength(2);
    });
    expect(within(tracklist).getByText("Encore 2 places à pourvoir")).toBeDefined();
  });

  it("valide puis déverrouille la tracklist (R8)", async () => {
    const etat = { projet: PROJET, sons: [ligne(MINUIT, "Minuit", "retenu", 1)] };
    await monterApplication(
      `/projets/${ID_PROJET}`,
      api(etat, {
        [`POST /projets/${ID_PROJET}/validation`]: () => {
          etat.projet = { ...PROJET, valide: true };
          return {
            statut: 201,
            corps: { projetId: ID_PROJET, valideLe: "2026-12-10T09:00:00Z", tracklist: [MINUIT] },
          };
        },
        [`DELETE /projets/${ID_PROJET}/validation`]: () => {
          etat.projet = PROJET;
          return { statut: 204 };
        },
      }),
    );
    await fireEvent.click(await screen.findByRole("button", { name: "Valider la tracklist" }));
    const deverrouiller = await screen.findByRole("button", { name: "Déverrouiller" });
    expect(
      screen.getByRole<HTMLSelectElement>("combobox", { name: "Décision pour Minuit" }).disabled,
    ).toBe(true);
    await fireEvent.click(deverrouiller);
    expect(await screen.findByRole("button", { name: "Valider la tracklist" })).toBeDefined();
  });
});

describe("Écran 10 : créer un projet et ranger ses sons", () => {
  it("crée l'EP, ajoute deux sons, change l'ordre et envoie la liste", async () => {
    const projets: unknown[] = [];
    const listes: unknown[] = [];
    const etat = { projet: PROJET, sons: [] as SonDuProjet[] };
    await monterApplication(
      "/projets/nouveau",
      api(etat, {
        "POST /projets": async (requete) => {
          projets.push(await requete.json());
          return { statut: 201, corps: PROJET };
        },
        [`PUT /projets/${ID_PROJET}/sons`]: async (requete) => {
          listes.push(await requete.json());
          return { statut: 200, corps: { elements: [] } };
        },
      }),
    );
    await fireEvent.update(
      await screen.findByRole("textbox", { name: "Titre du projet (obligatoire)" }),
      "Avant l’aube",
    );
    await fireEvent.click(await screen.findByRole("button", { name: "Ajouter « Minuit »" }));
    await fireEvent.click(screen.getByRole("button", { name: "Ajouter « Brume »" }));
    await fireEvent.click(screen.getByRole("button", { name: "Monter « Brume »" }));
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer le projet" }));

    await waitFor(() => {
      expect(listes).toEqual([
        {
          sons: [
            { sonId: BRUME, decision: "candidat" },
            { sonId: MINUIT, decision: "candidat" },
          ],
        },
      ]);
    });
    expect(projets[0]).toMatchObject({ titre: "Avant l’aube", type: "ep", visibilite: "privee" });
    expect(await screen.findByRole("heading", { level: 1, name: "Avant l’aube" })).toBeDefined();
  });

  it("liste les projets", async () => {
    await monterApplication("/projets", api({ projet: PROJET, sons: [] }));
    expect(await screen.findByRole("link", { name: "Avant l’aube" })).toBeDefined();
    expect(screen.getByText("2 candidats pour 4 places")).toBeDefined();
  });

  it("supprime le projet en deux temps et revient à la liste", async () => {
    let supprime = false;
    await monterApplication(
      `/projets/${ID_PROJET}/modifier`,
      api(
        { projet: PROJET, sons: [] },
        {
          [`DELETE /projets/${ID_PROJET}`]: () => {
            supprime = true;
            return { statut: 204 };
          },
        },
      ),
    );
    await fireEvent.click(
      await screen.findByRole("button", { name: "Supprimer « Avant l’aube »" }),
    );
    expect(supprime).toBe(false);
    const confirmer = screen.getByRole("button", { name: "Oui, supprimer le projet" });
    await waitFor(() => {
      expect(document.activeElement).toBe(confirmer);
    });
    await fireEvent.click(confirmer);
    expect(await screen.findByRole("heading", { level: 1, name: "Projets" })).toBeDefined();
    expect(supprime).toBe(true);
  });

  it("partage le projet entier depuis son tableau de bord", async () => {
    const corps: unknown[] = [];
    const { routeur } = await monterApplication(
      `/projets/${ID_PROJET}`,
      api(
        { projet: PROJET, sons: [ligne(MINUIT, "Minuit", "retenu", 1)] },
        {
          "GET /partages": () => ({
            statut: 200,
            corps: { elements: [], pagination: { page: 1, limit: 50, total: 0 } },
          }),
          "POST /partages": async (requete) => {
            corps.push(await requete.json());
            return {
              statut: 201,
              corps: {
                jeton: "Pr9fQ2vR7tLm4NaB8cWz3Q",
                url: "https://avant-premiere.test/p/Pr9fQ2vR7tLm4NaB8cWz3Q",
                cible: { type: "projet", id: ID_PROJET },
                sondageId: null,
                expireLe: null,
                ecoutesMax: 50,
                ecoutesUtilisees: 0,
                commentairesAutorises: true,
                anonymatAutorise: true,
                aveugle: true,
                statut: "actif",
              },
            };
          },
        },
      ),
    );

    const partager = await screen.findByRole("link", { name: "Partager « Avant l’aube »" });
    expect(partager.getAttribute("href")).toBe(`/partages?projet=${ID_PROJET}`);
    await routeur.push(`/partages?projet=${ID_PROJET}`);
    const fenetre = await screen.findByRole("dialog", { name: "Créer un partage" });
    expect(within(fenetre).getByLabelText<HTMLSelectElement>("Projet à partager").value).toBe(
      ID_PROJET,
    );
    await fireEvent.click(within(fenetre).getByRole("button", { name: "Créer le lien" }));
    expect(
      await within(fenetre).findByRole("textbox", { name: "Lien de partage créé" }),
    ).toBeDefined();
    expect(corps).toEqual([expect.objectContaining({ cible: { type: "projet", id: ID_PROJET } })]);
  });
});
