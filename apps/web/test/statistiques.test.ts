import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it, vi } from "vitest";

import {
  couleurChaleur,
  ilYA,
  lectureComparaison,
  lecturesParBarre,
  nomAuteur,
  pastille,
} from "@/features/statistiques/format";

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

describe("calculs de l'écran 3", () => {
  it("dit l'ancienneté d'un commentaire", () => {
    const maintenant = new Date("2026-12-11T12:00:00Z");
    const avant = (ms: number) => new Date(maintenant.getTime() - ms);
    expect(ilYA(avant(10_000), maintenant)).toBe("à l’instant");
    expect(ilYA(avant(5 * 60_000), maintenant)).toBe("il y a 5 min");
    expect(ilYA(avant(5 * 3_600_000), maintenant)).toBe("il y a 5 h");
    expect(ilYA(avant(30 * 3_600_000), maintenant)).toBe("hier");
    expect(ilYA(avant(3 * 86_400_000), maintenant)).toBe("il y a 3 j");
  });

  it("colore selon les réécoutes et regroupe les lectures par barre", () => {
    expect(couleurChaleur(0)).toContain("var(--chaleur-1) 0%");
    expect(couleurChaleur(1)).toContain("var(--chaleur-2) 100%");
    expect(lecturesParBarre([1, 5, 2, 0], 1000, 4000, 2)).toEqual([5, 2]);
  });

  it("résume la comparaison des versions", () => {
    const mix = (libelle: string, votes: number, taux: number | null) => ({
      libelle,
      votes,
      tauxEcouteComplete: taux,
    });
    expect(lectureComparaison([mix("Mix 1", 2, 0.5), mix("Mix 2", 2, 0.6)])).toBeUndefined();
    expect(lectureComparaison([mix("Mix 1 · basse", 3, 0.84), mix("Mix 2", 1, 0.79)])).toBe(
      "Mix 1 mène : 75 % des votes et 5 points d’écoute complète en plus.",
    );
    expect(lectureComparaison([mix("Mix 1", 3, 0.7), mix("Mix 2", 1, 0.79)])).toMatch(
      /9 points d’écoute complète en moins/u,
    );
    expect(lectureComparaison([mix("Mix 1", 3, 0.7), mix("Mix 2", 1, 0.7)])).toMatch(/égale/u);
    expect(lectureComparaison([mix("Mix 1", 3, null), mix("Mix 2", 1, 0.7)])).toBe(
      "Mix 1 mène : 75 % des votes.",
    );
    expect(pastille("Léa")).toEqual(pastille("Léa"));
    expect(nomAuteur({ prenom: null, anonyme: false })).toBe("Un proche");
  });
});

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
    expect(screen.getByText(/Passage le plus réécouté :/u).parentElement?.textContent).toMatch(
      /0:00 – 0:15\s+· 4 lectures/u,
    );
    const donnees = screen.getByRole("table");
    expect(within(donnees).getAllByRole("row").length).toBeGreaterThan(1);

    const comparaison = screen.getByRole("region", { name: "Comparer les versions" });
    const enTete = within(comparaison).getByText("En tête");
    expect(enTete.closest("li")?.textContent).toMatch(/Mix 2/u);
    expect(within(comparaison).getByText(/Mix 2 mène : 80 % des votes/u)).toBeDefined();
  });

  it("liste les commentaires, le projet d'où l'on vient et les liens actifs", async () => {
    await monterApplication(`/sons/${ID_SON}/statistiques`, {
      ...api([]),
      [`GET /sons/${ID_SON}/commentaires`]: () => ({
        statut: 200,
        corps: {
          elements: [
            {
              id: "c_01m9fhpmnxen99ac0qmjxvr9d2",
              sonId: ID_SON,
              versionId: MIX2,
              auteur: { prenom: "Hugo", anonyme: false },
              positionMs: 20_000,
              texte: "Le refrain !",
              creeLe: "2026-12-09T08:00:00Z",
            },
            {
              id: "c_01m9fhpmnxen99ac0qmjxvr9d1",
              sonId: ID_SON,
              versionId: PRINCIPALE,
              auteur: { prenom: null, anonyme: true },
              positionMs: 5000,
              texte: "Belle intro.",
              creeLe: "2026-12-09T08:00:00Z",
            },
          ],
          visiblesApresTonAvis: false,
        },
      }),
      [`GET /sons/${ID_SON}/projets`]: () => ({
        statut: 200,
        corps: {
          elements: [
            {
              id: "p_01m9fhpmnxen99ac0d589mj9z0",
              type: "ep",
              titre: "Avant l’aube",
              decision: "retenu",
            },
          ],
        },
      }),
      "GET /partages": () => ({
        statut: 200,
        corps: { elements: [], pagination: { page: 1, limit: 1, total: 3 } },
      }),
    });

    const liste = await screen.findByRole("region", { name: /Commentaires/u });
    const boutons = await within(liste).findAllByRole("button");
    expect(boutons.map((bouton) => bouton.getAttribute("aria-label"))).toEqual([
      "Anonyme à 5 s : Belle intro.",
      "Hugo à 20 s : Le refrain !",
    ]);
    expect(await screen.findByRole("link", { name: "Avant l’aube" })).toBeDefined();
    expect(await screen.findByText(/3 liens actifs/u)).toBeDefined();
    const [, hugo] = boutons;
    if (hugo === undefined) throw new Error("Commentaire de Hugo absent.");
    await fireEvent.focus(hugo);
    await fireEvent.update(screen.getByRole("combobox", { name: "Afficher" }), PRINCIPALE);
    await waitFor(() => {
      expect(within(liste).getAllByRole("button")).toHaveLength(1);
    });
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

  it("écoute le pic puis une autre version dans le lecteur du studio", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      this.dispatchEvent(new Event("play"));
      return Promise.resolve();
    });
    const version = (id: string) => ({
      statut: 200,
      corps: {
        id,
        sonId: ID_SON,
        libelle: "Mix",
        principale: id === PRINCIPALE,
        statut: "pret",
        dureeMs: 30_000,
        formeOndeUrl: null,
        ecouteUrl: `https://stockage.test/${id}.m4a`,
        ajouteeLe: "2026-12-10T08:00:00Z",
      },
    });
    await monterApplication(`/sons/${ID_SON}/statistiques`, {
      ...api([]),
      [`GET /versions/${PRINCIPALE}`]: () => version(PRINCIPALE),
      [`GET /versions/${MIX2}`]: () => version(MIX2),
    });

    await fireEvent.click(await screen.findByRole("button", { name: /Écouter le pic/u }));
    const lecteur = await screen.findByRole("region", { name: "Lecteur" });
    expect(await within(lecteur).findByRole("button", { name: "Pause" })).toBeDefined();
    expect(lecteur.querySelector("audio")?.src).toBe(`https://stockage.test/${PRINCIPALE}.m4a`);

    await fireEvent.update(within(lecteur).getByRole("combobox", { name: "Version" }), MIX2);
    await waitFor(() => {
      expect(lecteur.querySelector("audio")?.src).toBe(`https://stockage.test/${MIX2}.m4a`);
    });
    await fireEvent.click(within(lecteur).getByRole("button", { name: "Fermer le lecteur" }));
    expect(screen.queryByRole("region", { name: "Lecteur" })).toBeNull();
    vi.restoreAllMocks();
  });
});
