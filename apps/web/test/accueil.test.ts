import { screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication } from "./outils";

import type { ApiSimulee } from "./outils";

const ID_PROJET = "p_01m9fhpmnxen99ac0d589mj9z0";

function liste(elements: unknown[], total = elements.length) {
  return { statut: 200, corps: { elements, pagination: { page: 1, limit: 1, total } } };
}

function api(etat: { sons: number; projets: unknown[]; partages: number }): ApiSimulee {
  return {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    "GET /sons": () => liste([], etat.sons),
    "GET /projets": () => liste(etat.projets),
    "GET /partages": () => liste([], etat.partages),
  };
}

describe("accueil du studio", () => {
  it("guide un artiste sans projet en trois pas, et coche ceux qui sont faits", async () => {
    await monterApplication("/studio", api({ sons: 3, projets: [], partages: 0 }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Léa Nova." }),
    ).toBeDefined();
    expect(screen.getByText("1 sur 3 faits.")).toBeDefined();
    const etapes = within(screen.getByRole("list", { name: "Premiers pas" })).getAllByRole(
      "listitem",
    );
    expect(etapes).toHaveLength(3);
    expect(within(etapes[0] ?? document.body).getByRole("heading").textContent).toContain("(fait)");
    expect(
      within(etapes[1] ?? document.body).getByRole("link", { name: "Créer un projet" }),
    ).toBeDefined();
    expect(
      within(etapes[2] ?? document.body).getByRole("link", { name: "Créer un partage" }),
    ).toBeDefined();
  });

  it("ouvre le tableau de bord du dernier projet, comme la maquette", async () => {
    const projet = {
      id: ID_PROJET,
      type: "ep",
      titre: "Avant l’aube",
      sons: 2,
      placesVisees: 4,
      valide: false,
      pochetteUrl: null,
      visibilite: "privee",
      creeLe: "2026-12-10T08:00:00Z",
    };
    const { routeur } = await monterApplication(
      "/studio",
      api({ sons: 2, projets: [projet], partages: 1 }),
    );

    await waitFor(() => {
      expect(routeur.currentRoute.value.path).toBe(`/projets/${ID_PROJET}`);
    });
  });
});
