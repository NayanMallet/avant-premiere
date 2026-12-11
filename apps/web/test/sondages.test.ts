import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { construireSondage, nouvelleOption } from "@/features/sondages/brouillon";

import { COMPTE, monterApplication } from "./outils";

import type { ApiSimulee } from "./outils";

const ID_SON = "so_01m9fhpmnxen99ac0d589mj9z0";
const MIX1 = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const MIX2 = "v_01m9fhpmnxen99ac0qmjxvr9d7";
const OUVERT = "sd_01m9fhpmnxen99ac0qmjxvr9f1";
const CLOS = "sd_01m9fhpmnxen99ac0qmjxvr9f4";
const OPTION_A = "op_01m9fhpmnxen99ac0qmjxvr9f2";
const OPTION_B = "op_01m9fhpmnxen99ac0qmjxvr9f3";

const RESUMES = [
  { id: OUVERT, question: "Quel mix préfères-tu ?", statut: "ouvert", votants: 13 },
  { id: CLOS, question: "Quel refrain pour Toulouse 3h ?", statut: "clos", votants: 17 },
];

function detail(id: string, statut: string) {
  return {
    id,
    question: RESUMES.find((resume) => resume.id === id)?.question,
    aveugle: id === CLOS,
    statut,
    clotureLe: null,
    resultatsVisibles: "apres_vote",
    options: [
      { id: OPTION_A, libelle: "Mix 1", versionId: MIX1 },
      { id: OPTION_B, libelle: "Refrain 2", sonId: ID_SON, debutMs: 112_000, finMs: 134_000 },
    ],
    liens: {},
  };
}

function resultats(id: string, statut: string) {
  return {
    sondageId: id,
    statut,
    votants: 13,
    options: [
      { id: OPTION_A, libelle: "Mix 1", votes: 8 },
      { id: OPTION_B, libelle: "Refrain 2", votes: 5 },
    ],
  };
}

function api(surcharges: ApiSimulee = {}): ApiSimulee {
  let clos = false;
  const statutOuvert = () => (clos ? "clos" : "ouvert");
  return {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    "GET /sondages": (requete) => {
      const statut = new URL(requete.url).searchParams.get("statut");
      const elements = RESUMES.map((resume) =>
        resume.id === OUVERT ? { ...resume, statut: statutOuvert() } : resume,
      ).filter((resume) => statut === null || resume.statut === statut);
      return {
        statut: 200,
        corps: { elements, pagination: { page: 1, limit: 50, total: elements.length } },
      };
    },
    [`GET /sondages/${OUVERT}`]: () => ({ statut: 200, corps: detail(OUVERT, statutOuvert()) }),
    [`GET /sondages/${CLOS}`]: () => ({ statut: 200, corps: detail(CLOS, "clos") }),
    [`GET /sondages/${OUVERT}/resultats`]: () => ({
      statut: 200,
      corps: resultats(OUVERT, statutOuvert()),
    }),
    [`GET /sondages/${CLOS}/resultats`]: () => ({ statut: 200, corps: resultats(CLOS, "clos") }),
    [`POST /sondages/${OUVERT}/cloture`]: () => {
      clos = true;
      return {
        statut: 200,
        corps: { sondageId: OUVERT, clotureLe: "2026-12-10T10:00:00Z", votants: 13 },
      };
    },
    "GET /sons": () => ({
      statut: 200,
      corps: {
        elements: [
          {
            id: ID_SON,
            titre: "Minuit sur la Garonne",
            statut: "pret",
            visibilite: "privee",
            dureeMs: 192_000,
            versions: 2,
          },
        ],
        pagination: { page: 1, limit: 50, total: 1 },
      },
    }),
    [`GET /sons/${ID_SON}`]: () => ({ statut: 200, corps: { id: ID_SON, titre: "Minuit" } }),
    [`GET /versions/${MIX1}`]: () => ({ statut: 200, corps: { id: MIX1, sonId: ID_SON } }),
    [`GET /sons/${ID_SON}/versions`]: () => ({
      statut: 200,
      corps: {
        elements: [
          { id: MIX1, libelle: "Mix 1 · basse ronde", principale: true, statut: "pret" },
          { id: MIX2, libelle: "Mix 2 · voix en avant", principale: false, statut: "pret" },
        ],
      },
    }),
    ...surcharges,
  };
}

describe("Écran 14 : les sondages de l'artiste", () => {
  it("liste les sondages avec leurs résultats et filtre par statut", async () => {
    await monterApplication("/sondages", api());

    expect(await screen.findByRole("heading", { level: 1, name: "Sondages" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Sondages" })).toBeDefined();
    const resultatsOuvert = await screen.findByRole("list", {
      name: "Résultats de « Quel mix préfères-tu ? »",
    });
    expect(await within(resultatsOuvert).findByText("62 %")).toBeDefined();
    expect(within(resultatsOuvert).getByText("· en tête")).toBeDefined();
    expect(within(resultatsOuvert).getByText("extrait 1:52–2:14")).toBeDefined();
    expect(
      (
        await screen.findByRole("link", {
          name: "Statistiques du son de « Quel mix préfères-tu ? »",
        })
      ).getAttribute("href"),
    ).toBe(`/sons/${ID_SON}/statistiques`);

    await fireEvent.click(screen.getByRole("button", { name: /^Clos/u }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Quel mix préfères-tu ?" })).toBeNull();
    });
    expect(screen.getByRole("heading", { name: "Quel refrain pour Toulouse 3h ?" })).toBeDefined();
    expect(screen.getByText(/à l’aveugle/u)).toBeDefined();
  });

  it("clôt un sondage ouvert sur demande (ligne 73)", async () => {
    await monterApplication("/sondages", api());

    await fireEvent.click(
      await screen.findByRole("button", {
        name: "Clore maintenant le sondage « Quel mix préfères-tu ? »",
      }),
    );
    await waitFor(() => {
      expect(screen.queryAllByRole("button", { name: /^Clore maintenant/u })).toHaveLength(0);
    });
  });

  it("crée un sondage entre deux versions, après avoir signalé ce qui manque", async () => {
    const corps: unknown[] = [];
    await monterApplication(
      "/sondages",
      api({
        "POST /sondages": async (requete) => {
          corps.push(await requete.json());
          return { statut: 201, corps: { ...detail(OUVERT, "ouvert"), question: "Lequel ?" } };
        },
      }),
    );

    await fireEvent.click(await screen.findByRole("button", { name: "Nouveau sondage" }));
    const fenetre = await screen.findByRole("dialog", { name: "Nouveau sondage" });
    await fireEvent.click(within(fenetre).getByRole("button", { name: "Créer le sondage" }));
    expect(await within(fenetre).findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("3 erreurs"),
    );

    await fireEvent.update(within(fenetre).getByLabelText(/Question/u), "Lequel ?");
    const [son1, son2] = within(fenetre).getAllByRole("combobox", { name: "Son" });
    if (son1 === undefined || son2 === undefined) throw new Error("Deux options attendues.");
    await within(son1).findByRole("option", { name: "Minuit sur la Garonne" });
    await fireEvent.update(son1, ID_SON);
    await fireEvent.update(son2, ID_SON);
    const [version1, version2] = within(fenetre).getAllByRole("combobox", { name: "Version" });
    if (version1 === undefined || version2 === undefined) throw new Error("Deux versions.");
    await waitFor(() => {
      expect(within(version2).getAllByRole("option")).toHaveLength(3);
    });
    await fireEvent.update(version1, MIX1);
    await fireEvent.update(version2, MIX2);
    await fireEvent.click(within(fenetre).getByRole("switch", { name: "Sondage à l’aveugle" }));
    await fireEvent.click(within(fenetre).getByRole("button", { name: "Créer le sondage" }));

    await waitFor(() => {
      expect(corps).toEqual([
        {
          question: "Lequel ?",
          options: [
            { libelle: "Mix 1 · basse ronde", versionId: MIX1 },
            { libelle: "Mix 2 · voix en avant", versionId: MIX2 },
          ],
          aveugle: true,
          resultatsVisibles: "apres_vote",
          clotureLe: null,
        },
      ]);
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});

describe("Nouveau sondage : la saisie d'un extrait", () => {
  it("transforme m:ss en millisecondes et refuse une fin avant le début", () => {
    const extrait = { ...nouvelleOption(1, ID_SON), type: "extrait" as const };
    const saisie = {
      question: "Quel refrain ?",
      aveugle: false,
      resultatsApresVote: false,
      cloture: "",
      options: [
        { ...extrait, debut: "0:48", fin: "1:10" },
        { ...extrait, cle: 2, debut: "2:14", fin: "1:52" },
      ],
    };
    const refuse = construireSondage(saisie);
    expect("erreurs" in refuse && Object.keys(refuse.erreurs)).toEqual(["extrait-2"]);

    const valide = construireSondage({
      ...saisie,
      options: [saisie.options[0], { ...extrait, cle: 2, debut: "1:52", fin: "2:14" }],
    } as typeof saisie);
    if (!("corps" in valide)) throw new Error("Saisie valide refusée.");
    expect(valide.corps.resultatsVisibles).toBe("artiste");
    expect(valide.corps.options).toEqual([
      { libelle: "Extrait A", sonId: ID_SON, debutMs: 48_000, finMs: 70_000 },
      { libelle: "Extrait B", sonId: ID_SON, debutMs: 112_000, finMs: 134_000 },
    ]);
  });
});
