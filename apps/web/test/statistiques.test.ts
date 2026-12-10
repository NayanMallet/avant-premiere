import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication } from "./outils";

import type { ApiSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

type StatistiquesSon = components["schemas"]["StatistiquesSon"];

const ID_SON = "so_01m9fhpmnxen99ac0d589mj9z0";
const PRINCIPALE = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const MIX2 = "v_01m9fhpmnxen99ac0qmjxvr9d7";

const SON = {
  id: ID_SON,
  artiste: { id: COMPTE.id, slug: "lea-nova", nomScene: "Léa Nova" },
  titre: "Nuit blanche",
  dureeMs: 30_000,
  visibilite: "privee",
  slug: null,
  statut: "pret",
  tags: [],
  artistes: [],
  commentairesAutorises: true,
  votesAutorises: true,
  telechargementAutorise: false,
  pochetteUrl: null,
  versionPrincipaleId: PRINCIPALE,
  versions: [
    { id: PRINCIPALE, libelle: "Version principale", dureeMs: 30_000 },
    { id: MIX2, libelle: "Mix 2", dureeMs: 30_000 },
  ],
  creeLe: "2026-12-10T08:00:00Z",
};

function statistiques(versionId: string | null, auditeurs: number): StatistiquesSon {
  return {
    sonId: ID_SON,
    versionId,
    periode: { depuis: null, jusqua: null },
    ecoutes: auditeurs + 2,
    auditeurs,
    auditeursAnonymes: 1,
    tauxEcouteComplete: 0.75,
    retention: [
      { positionMs: 0, part: 1 },
      { positionMs: 15_000, part: 0.5 },
    ],
    lecturesParPassage: { pasMs: 1000, valeurs: [4, 4, 6, 2] },
    pic: { debutMs: 0, finMs: 15_000, lectures: 4 },
    assezDeDonnees: auditeurs >= 5,
  };
}

function api(versionsDemandees: (string | null)[]): ApiSimulee {
  return {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    [`GET /sons/${ID_SON}`]: () => ({ statut: 200, corps: SON }),
    [`GET /sons/${ID_SON}/statistiques`]: (requete) => {
      const version = new URL(requete.url).searchParams.get("version_id");
      versionsDemandees.push(version);
      return { statut: 200, corps: statistiques(version, version === null ? 6 : 3) };
    },
    [`GET /sons/${ID_SON}/comparaison`]: () => ({
      statut: 200,
      corps: {
        sonId: ID_SON,
        versions: [
          {
            versionId: PRINCIPALE,
            libelle: "Version principale",
            ecoutes: 5,
            votes: 1,
            tauxEcouteComplete: 0.6,
            reecoutes: 2,
          },
          {
            versionId: MIX2,
            libelle: "Mix 2",
            ecoutes: 3,
            votes: 4,
            tauxEcouteComplete: 0.9,
            reecoutes: 5,
          },
        ],
      },
    }),
  };
}

function tuile(nom: string): HTMLElement {
  const terme = screen.getAllByRole("term").find((element) => element.textContent.trim() === nom);
  const valeur = terme?.nextElementSibling;
  if (!(valeur instanceof HTMLElement)) throw new Error(`Tuile « ${nom} » introuvable`);
  return valeur;
}

describe("Écran 3 : les statistiques d'un son", () => {
  it("montre les chiffres de toutes les versions, le pic et les données en tableau", async () => {
    await monterApplication(`/sons/${ID_SON}/statistiques`, api([]));

    expect(await screen.findByRole("heading", { level: 1, name: "Nuit blanche" })).toBeDefined();
    await waitFor(() => {
      expect(tuile("Écoutes").textContent).toBe("8");
    });
    expect(tuile("Écoute complète").textContent.trim()).toBe("75 %");
    await waitFor(() => {
      expect(tuile("Réécoutes").textContent).toBe("7");
    });
    expect(screen.queryByText("Pas encore assez d’écoutes pour conclure.")).toBeNull();
    expect(screen.getByText(/Passage le plus réécouté/u).parentElement?.textContent).toMatch(
      /0:00 – 0:15 · 4 lectures/u,
    );
    const donnees = screen.getByRole("table");
    expect(within(donnees).getAllByRole("row").length).toBeGreaterThan(1);

    const comparaison = screen.getByRole("region", { name: "Comparer les versions" });
    const enTete = within(comparaison).getByText("En tête");
    expect(enTete.closest("li")?.textContent).toMatch(/Mix 2/u);
  });

  it("filtre sur une version et prévient sous 5 proches (R21)", async () => {
    const demandees: (string | null)[] = [];
    await monterApplication(`/sons/${ID_SON}/statistiques`, api(demandees));

    await fireEvent.update(await screen.findByRole("combobox", { name: "Afficher" }), MIX2);
    expect(await screen.findByText("Pas encore assez d’écoutes pour conclure.")).toBeDefined();
    expect(demandees).toEqual([null, MIX2]);
    await waitFor(() => {
      expect(tuile("Réécoutes").textContent).toBe("5");
    });
  });
});
