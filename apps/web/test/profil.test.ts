import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it, vi } from "vitest";

import { genresDepuisTexte, hote, joursAvant } from "@/features/artistes/format";

import { COMPTE, monterApplication, probleme, SANS_SESSION } from "./outils";

import type { ApiSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

type Artiste = components["schemas"]["Artiste"];

const ARTISTE: Artiste = {
  slug: "lea-nova",
  nomScene: "Léa Nova",
  ville: "Toulouse",
  genres: ["rap", "pop"],
  bio: "Voix, prods, nuits blanches.",
  photoUrl: null,
  banniereUrl: null,
  liens: [{ libelle: "Instagram", url: "https://www.instagram.com/leanova" }],
  prochaineSortie: {
    projetId: "p_01jfq8m4w6x2t9r3k5n7p00003",
    titre: "Avant l'aube",
    sortieLe: "2027-03-27",
    pochetteUrl: null,
  },
};

const SONS = {
  elements: [
    {
      id: "so_01jfq8m4w6x2t9r3k5n7p00004",
      titre: "Brume",
      dureeMs: 238_000,
      publieLe: "2026-11-20T17:00:00Z",
      pochetteUrl: null,
      ecouteUrl: "https://media.example/brume.m4a",
    },
  ],
  pagination: { page: 1, limit: 50, total: 1 },
};

function api(): { routes: ApiSimulee; envois: unknown[] } {
  const envois: unknown[] = [];
  const routes: ApiSimulee = {
    "GET /comptes/moi": () => ({
      statut: 200,
      corps: { ...COMPTE, artiste: { slug: ARTISTE.slug, nomScene: ARTISTE.nomScene } },
    }),
    "GET /artistes/lea-nova": () => ({ statut: 200, corps: ARTISTE }),
    "GET /artistes/lea-nova/sons": () => ({ statut: 200, corps: SONS }),
    "GET /sons": () => ({
      statut: 200,
      corps: {
        elements: [{ apercu: { ecoutes: 12 } }, { apercu: { ecoutes: 30 } }],
        pagination: { page: 1, limit: 50, total: 2 },
      },
    }),
    "GET /projets": () => ({
      statut: 200,
      corps: {
        elements: [
          { id: "p_1", type: "ep", titre: "Avant l’aube", sons: 6, pochetteUrl: null },
          { id: "p_2", type: "album", titre: "Rive gauche", sons: 3, pochetteUrl: null },
        ],
        pagination: { page: 1, limit: 50, total: 2 },
      },
    }),
    "GET /partages": () => ({
      statut: 200,
      corps: {
        elements: [{ statut: "actif", cible: { type: "projet", id: "p_1" } }],
        pagination: { page: 1, limit: 50, total: 1 },
      },
    }),
    "PATCH /artistes/moi": async (requete) => {
      const corps = (await requete.json()) as Partial<Artiste>;
      envois.push(corps);
      return { statut: 200, corps: { ...ARTISTE, ...corps } };
    },
  };
  return { routes, envois };
}

describe("écran 11 : page publique d'un artiste", () => {
  it("montre le profil, la prochaine sortie et les sons publiés, sans session", async () => {
    const { routes } = api();
    routes["GET /comptes/moi"] = SANS_SESSION;
    await monterApplication("/a/lea-nova", routes);

    expect(await screen.findByRole("heading", { name: "Léa Nova" })).toBeTruthy();
    expect(screen.getByText("Toulouse · rap, pop")).toBeTruthy();
    expect(screen.getByText("Sortie le 27 mars 2027")).toBeTruthy();
    expect(await screen.findByText("Brume")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Instagram/u }).getAttribute("href")).toBe(
      "https://www.instagram.com/leanova",
    );
    expect(screen.getByText(/s’écoutent en privé avant leur sortie/u)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Changer la bannière" })).toBeNull();
  });

  it("vue invitée : rappelle le lien de l'invité et joue un son public (écart M7g)", async () => {
    const jeton = "Zx8Kp2Lm9Qw4Rt6Yu1Io3A";
    const { routes } = api();
    routes["GET /comptes/moi"] = SANS_SESSION;
    const requetes: string[] = [];
    routes["GET /artistes/lea-nova"] = (requete) => {
      requetes.push(new URL(requete.url).search);
      return {
        statut: 200,
        corps: {
          ...ARTISTE,
          partageAvecToi: {
            cible: "projet",
            titre: "Avant l'aube",
            pochetteUrl: null,
            partageLe: "2026-12-02T10:00:00Z",
            expireLe: null,
          },
        },
      };
    };
    const jouer = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    await monterApplication({ path: "/a/lea-nova", state: { jeton } }, routes);

    const carte = await screen.findByRole("region", { name: "Partagé avec toi" });
    expect(requetes).toEqual([`?jeton=${jeton}`]);
    expect(within(carte).getByText("Projet · partagé avec toi le 2 déc.")).toBeTruthy();
    expect(
      within(carte).getByRole("link", { name: "Écouter « Avant l'aube »" }).getAttribute("href"),
    ).toBe(`/p/${jeton}`);
    expect(screen.queryByText(/s’écoutent en privé avant leur sortie/u)).toBeNull();

    await fireEvent.click(await screen.findByRole("button", { name: "Écouter « Brume »" }));
    expect(jouer).toHaveBeenCalled();
    jouer.mockRestore();
  });

  it("dit qu'une adresse inconnue n'existe pas", async () => {
    await monterApplication("/a/personne", {
      "GET /comptes/moi": SANS_SESSION,
      "GET /artistes/personne": () => probleme("ressource-introuvable", 404),
      "GET /artistes/personne/sons": () => probleme("ressource-introuvable", 404),
    });
    expect(await screen.findByText("Cette page n’existe pas.")).toBeTruthy();
  });
});

describe("écran 11 : mon profil", () => {
  it("bascule l'aperçu visiteur et enregistre le profil modifié", async () => {
    const { routes, envois } = api();
    await monterApplication("/profil", routes);

    await screen.findByRole("heading", { name: "Léa Nova" });
    const proches = await screen.findByRole("region", { name: "Partagé avec tes proches" });
    expect(await within(proches).findByText("EP · 6 sons · 1 lien actif")).toBeTruthy();
    expect(within(proches).getByRole("link", { name: "Gérer « Avant l’aube »" })).toBeTruthy();
    expect(
      within(proches).getByRole("link", { name: "Partager « Rive gauche »" }).getAttribute("href"),
    ).toBe("/partages?projet=p_2");
    expect(screen.getByText("42")).toBeTruthy();
    expect(screen.getByText("Chiffres visibles seulement par toi", { exact: false })).toBeTruthy();

    await fireEvent.click(screen.getByRole("button", { name: "Visiteur" }));
    expect(screen.getByText(/telle qu’un visiteur la voit/u)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Partagé avec tes proches" })).toBeNull();
    expect(screen.queryByText("Chiffres visibles seulement par toi", { exact: false })).toBeNull();

    await fireEvent.click(screen.getByRole("button", { name: "Modifier le profil" }));
    const dialogue = await screen.findByRole("dialog", { name: "Modifier ton profil" });
    await fireEvent.update(within(dialogue).getByLabelText("Ville"), "Bordeaux");
    await fireEvent.update(within(dialogue).getByLabelText("Genres"), "rap, Rap, électro");
    await fireEvent.click(within(dialogue).getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(envois).toHaveLength(1);
    });
    expect(envois[0]).toMatchObject({ ville: "Bordeaux", genres: ["rap", "électro"] });
  });

  it("remet l'adresse déjà prise en face de son champ", async () => {
    const { routes } = api();
    routes["PATCH /artistes/moi"] = () => probleme("adresse-deja-prise", 409);
    await monterApplication("/profil", routes);

    await fireEvent.click(await screen.findByRole("button", { name: "Modifier le profil" }));
    const dialogue = await screen.findByRole("dialog");
    await fireEvent.click(within(dialogue).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      expect(
        within(dialogue).getByLabelText("Adresse de ta page").getAttribute("aria-invalid"),
      ).toBe("true");
    });
  });

  it("calcule le compte à rebours, l'hôte des liens et les genres saisis", () => {
    expect(joursAvant("2027-03-27", new Date("2027-03-20T23:00:00Z"))).toBe(7);
    expect(joursAvant("2020-01-01")).toBe(0);
    expect(hote("https://www.instagram.com/x")).toBe("instagram.com");
    expect(hote("pas une adresse")).toBe("pas une adresse");
    expect(genresDepuisTexte(" rap, , Pop,pop ")).toEqual(["rap", "Pop"]);
  });
});
