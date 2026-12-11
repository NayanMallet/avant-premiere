import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication, probleme } from "./outils";

import type { ApiSimulee, ReponseSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

type Son = components["schemas"]["Son"];
type SonResume = components["schemas"]["SonResume"];
type ProjetResume = components["schemas"]["ProjetResume"];
type VersionListee = components["schemas"]["VersionListee"];

const ID_SON = "so_01m9fhpmnxen99ac0d589mj9z0";
const ID_PRINCIPALE = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const ID_MIX2 = "v_01m9fhpmnxen99ac0qmjxvr9d7";
const ID_MIX3 = "v_01m9fhpmnxen99ac0qmjxvr9d8";

function sonDetaille(surcharges: Partial<Son> = {}): Son {
  return {
    id: ID_SON,
    artiste: { id: COMPTE.id, slug: "lea-nova", nomScene: "Léa Nova" },
    titre: "Nuit blanche",
    dureeMs: 192_000,
    visibilite: "privee",
    slug: null,
    statut: "pret",
    tags: [],
    artistes: [],
    commentairesAutorises: true,
    votesAutorises: true,
    telechargementAutorise: false,
    pochetteUrl: null,
    versionPrincipaleId: ID_PRINCIPALE,
    versions: [{ id: ID_PRINCIPALE, libelle: "Version principale", dureeMs: 192_000 }],
    creeLe: "2026-12-10T08:00:00Z",
    ...surcharges,
  } as Son;
}

function resume(surcharges: Partial<SonResume> = {}): SonResume {
  return {
    id: ID_SON,
    titre: "Nuit blanche",
    statut: "pret",
    visibilite: "privee",
    dureeMs: 192_000,
    versions: 1,
    pochetteUrl: null,
    creeLe: "2026-12-10T08:00:00Z",
    apercu: {
      ecoutes: 0,
      commentaires: 0,
      tauxEcouteComplete: null,
      pic: null,
      formeOndeUrl: null,
      projet: null,
    },
    ...surcharges,
  };
}

function liste(elements: SonResume[], total = elements.length): ReponseSimulee {
  return { statut: 200, corps: { elements, pagination: { page: 1, limit: 20, total } } };
}

function avecCompte(api: ApiSimulee): ApiSimulee {
  return { "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }), ...api };
}

/** Pose des fichiers sur un champ de type file, comme une sélection dans le navigateur. */
async function choisirFichiers(champ: HTMLElement, fichiers: File[]): Promise<void> {
  Object.defineProperty(champ, "files", { value: fichiers, configurable: true });
  await fireEvent.change(champ);
}

function wav(nom: string, taille = 1024): File {
  return new File([new Uint8Array(taille)], nom, { type: "audio/wav" });
}

const ID_PROJET = "p_01m9fhpmnxen99ac0d589mj9z0";

function projetResume(surcharges: Partial<ProjetResume> = {}): ProjetResume {
  return {
    id: ID_PROJET,
    type: "ep",
    titre: "Avant l'aube",
    sons: 1,
    placesVisees: null,
    valide: false,
    pochetteUrl: null,
    visibilite: "privee",
    creeLe: "2026-11-21T10:00:00Z",
    ...surcharges,
  };
}

function bibliotheque(
  sons: SonResume[],
  projets: ProjetResume[] = [],
  autres: ApiSimulee = {},
): ApiSimulee {
  return avecCompte({
    "GET /sons": () => liste(sons),
    "GET /projets": () => ({
      statut: 200,
      corps: { elements: projets, pagination: { page: 1, limit: 50, total: projets.length } },
    }),
    [`GET /projets/${ID_PROJET}/sons`]: () => ({
      statut: 200,
      corps: {
        elements: [
          {
            position: 1,
            sonId: ID_SON,
            titre: "Nuit blanche",
            decision: "retenu",
            ecoutes: 12,
            tauxEcouteComplete: 0.5,
            reecoutes: 0,
            votes: 0,
            pochetteUrl: null,
          },
        ],
      },
    }),
    ...autres,
  });
}

describe("Écran 6 : sons, EP et albums", () => {
  it("mêle sons et projets par mois, avec chiffres, pic et actions", async () => {
    await monterApplication(
      "/sons",
      bibliotheque(
        [
          resume({
            apercu: {
              ecoutes: 212,
              commentaires: 7,
              tauxEcouteComplete: 0.82,
              pic: { debutMs: 72_000, finMs: 87_000 },
              formeOndeUrl: null,
              projet: { id: ID_PROJET, titre: "Avant l'aube", type: "ep" },
            },
            versions: 2,
          }),
          resume({
            id: "so_01m9fhpmnxen99ac0d589mj9z1",
            titre: "Brouillon",
            statut: "en_traitement",
            dureeMs: null,
            creeLe: "2026-11-03T08:00:00Z",
          }),
        ],
        [projetResume()],
      ),
    );

    const decembre = await screen.findByRole("region", { name: "Décembre 2026" });
    const carte = within(decembre).getByRole("article");
    expect(within(carte).getByText("· Dans l'EP Avant l'aube")).toBeDefined();
    expect(within(carte).getByText("2 versions")).toBeDefined();
    expect(within(carte).getByText("212 écoutes")).toBeDefined();
    expect(within(carte).getByText("7 commentaires")).toBeDefined();
    expect(within(carte).getByText("82 % d'écoute complète")).toBeDefined();
    expect(within(carte).getByText("Passage le plus écouté : de 1:12 à 1:27.")).toBeDefined();
    expect(
      within(carte).getByRole("link", { name: "Partager « Nuit blanche »" }).getAttribute("href"),
    ).toBe(`/partages?son=${ID_SON}`);
    expect(
      screen.getByRole("link", { name: "Modifier « Nuit blanche »" }).getAttribute("href"),
    ).toBe(`/sons/${ID_SON}`);

    const novembre = screen.getByRole("region", { name: "Novembre 2026" });
    const [ep, brouillon] = within(novembre).getAllByRole("article");
    expect(ep?.textContent).toContain("Avant l'aube");
    expect(await within(ep ?? novembre).findByText("Nuit blanche")).toBeDefined();
    expect(within(ep ?? novembre).getByText("12 écoutes")).toBeDefined();
    expect(within(brouillon ?? novembre).getByText("Préparation de l'écoute")).toBeDefined();
    expect(
      within(brouillon ?? novembre).getByText("Single · hors projet", { exact: false }),
    ).toBeDefined();
    expect(document.title).toBe("Sons · Avant-première");
  });

  it("filtre par type avec les nombres, et trie la liste", async () => {
    const demandes: URLSearchParams[] = [];
    await monterApplication(
      "/sons",
      bibliotheque([resume()], [projetResume()], {
        "GET /sons": (requete) => {
          demandes.push(new URL(requete.url).searchParams);
          return liste([resume()]);
        },
      }),
    );
    await screen.findByRole("region", { name: "Décembre 2026" });
    expect(screen.getByRole("button", { name: "Tout 2" })).toBeDefined();

    await fireEvent.click(screen.getByRole("button", { name: "EP 1" }));
    expect(screen.getByRole("button", { name: "EP 1" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("region", { name: "Décembre 2026" })).toBeNull();
    expect(screen.getByRole("region", { name: "Novembre 2026" })).toBeDefined();

    await fireEvent.click(screen.getByRole("button", { name: "Albums 0" }));
    expect(await screen.findByText("Rien dans cette catégorie.")).toBeDefined();

    await fireEvent.update(screen.getByLabelText("Trier par"), "titre");
    await waitFor(() => {
      expect(demandes.at(-1)?.get("tri")).toBe("titre");
    });
    expect(demandes.at(-1)?.get("limit")).toBe("50");
  });

  it("affiche un état vide sans son ni projet", async () => {
    await monterApplication("/sons", bibliotheque([]));

    expect(await screen.findByText("Aucun son pour l'instant.")).toBeDefined();
  });

  it("pagine les sons quand il y en a plus de 50", async () => {
    const pages: (string | null)[] = [];
    await monterApplication(
      "/sons",
      bibliotheque([], [], {
        "GET /sons": (requete) => {
          pages.push(new URL(requete.url).searchParams.get("page"));
          return liste([resume()], 120);
        },
      }),
    );

    expect(await screen.findByText("Page 1 sur 3")).toBeDefined();
    await fireEvent.click(screen.getByRole("button", { name: "Suivante" }));
    expect(await screen.findByText("Page 2 sur 3")).toBeDefined();
    expect(pages.at(-1)).toBe("2");
  });
});

describe("Écran 7 : importer des fichiers", () => {
  it("crée un son privé par fichier, envoie son audio puis passe aux infos", async () => {
    const creations: unknown[] = [];
    const envois: string[] = [];
    let numero = 0;
    const { routeur } = await monterApplication(
      "/importer",
      avecCompte({
        "POST /sons": async (requete) => {
          creations.push(await requete.json());
          numero += 1;
          return {
            statut: 201,
            corps: {
              id: `so_01m9fhpmnxen99ac0d589mj9z${String(numero)}`,
              titre: "x",
              visibilite: "privee",
              statut: "attente_audio",
              versionPrincipale: {
                id: `v_01m9fhpmnxen99ac0qmjxvr9d${String(numero)}`,
                libelle: "Version principale",
                statut: "attente_audio",
              },
              liens: {},
            },
          };
        },
        [`PUT /versions/v_01m9fhpmnxen99ac0qmjxvr9d1/audio`]: (requete) => {
          envois.push(requete.headers.get("content-type") ?? "");
          return { statut: 202, corps: {} };
        },
        [`PUT /versions/v_01m9fhpmnxen99ac0qmjxvr9d2/audio`]: () =>
          probleme("format-audio-non-supporte", 415),
      }),
    );

    await choisirFichiers(await screen.findByLabelText("Choisir des fichiers"), [
      wav("Nuit_blanche.wav"),
      wav("faux.wav"),
      wav("notes.txt"),
    ]);

    const fichiers = screen.getByRole("list", { name: "Fichiers importés" });
    await waitFor(() => {
      expect(within(fichiers).getByText(/Détail format-audio-non-supporte/u)).toBeDefined();
    });
    expect(within(fichiers).getByText(/Envoyé/u)).toBeDefined();
    expect(within(fichiers).getByText(/Format non pris en charge/u)).toBeDefined();
    expect(creations[0]).toEqual({ titre: "Nuit blanche", visibilite: "privee" });
    expect(envois).toEqual(["audio/wav"]);
    expect(screen.getByText("1 envoyé · 2 refusés")).toBeDefined();

    await fireEvent.click(screen.getByRole("button", { name: "Continuer : infos des sons" }));
    await waitFor(() => {
      expect(routeur.currentRoute.value.fullPath).toBe(
        "/importer/infos?sons=so_01m9fhpmnxen99ac0d589mj9z1",
      );
    });
  });

  it("refuse un fichier trop lourd sans l'envoyer", async () => {
    await monterApplication("/importer", avecCompte({}));

    const gros = wav("gros.wav");
    Object.defineProperty(gros, "size", { value: 201 * 1024 * 1024 });
    await choisirFichiers(await screen.findByLabelText("Choisir des fichiers"), [gros]);

    expect(await screen.findByText(/Fichier trop lourd/u)).toBeDefined();
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Continuer : infos des sons" })
        .disabled,
    ).toBe(true);
  });
});

describe("Écran 8 : les infos des sons importés", () => {
  it("signale un titre vide, envoie les infos puis confirme l'enregistrement", async () => {
    const modifications: Record<string, unknown>[] = [];
    await monterApplication(
      `/importer/infos?sons=${ID_SON}`,
      avecCompte({
        [`GET /sons/${ID_SON}`]: () => ({ statut: 200, corps: sonDetaille() }),
        [`PATCH /sons/${ID_SON}`]: async (requete) => {
          const corps = (await requete.json()) as Record<string, unknown>;
          modifications.push(corps);
          return { statut: 200, corps: sonDetaille({ titre: String(corps.titre) }) };
        },
      }),
    );

    const titre = await screen.findByLabelText("Titre du son (obligatoire)");
    await fireEvent.update(titre, "  ");
    await fireEvent.submit(screen.getByRole("form", { name: "Infos de « Nuit blanche »" }));
    expect(screen.getByText("Donne un titre à ton son.")).toBeDefined();
    expect(document.activeElement).toBe(titre);

    await fireEvent.update(titre, "Nuit blanche (démo)");
    await fireEvent.click(screen.getByLabelText(/Programmé/u));
    await fireEvent.submit(screen.getByRole("form", { name: "Infos de « Nuit blanche »" }));
    expect(screen.getByText("Choisis la date et l'heure de sortie.")).toBeDefined();

    await fireEvent.click(screen.getByLabelText(/Privé/u));
    await fireEvent.update(screen.getByLabelText("Tags"), "#Nuit, chill nuit");
    await fireEvent.update(screen.getByLabelText("Genre"), "electro");
    await fireEvent.update(screen.getByLabelText("Tempo (BPM)"), "124");
    await fireEvent.submit(screen.getByRole("form", { name: "Infos de « Nuit blanche »" }));

    expect(await screen.findByText("C’est enregistré.")).toBeDefined();
    expect(modifications[0]).toMatchObject({
      titre: "Nuit blanche (démo)",
      visibilite: "privee",
      genre: "electro",
      tags: ["nuit", "chill"],
      tempo: 124,
    });
    expect(modifications[0]).not.toHaveProperty("slug");
  });

  it("place les erreurs de l'API sur les champs", async () => {
    await monterApplication(
      `/importer/infos?sons=${ID_SON}`,
      avecCompte({
        [`GET /sons/${ID_SON}`]: () => ({
          statut: 200,
          corps: sonDetaille({ visibilite: "publique", slug: "nuit" }),
        }),
        [`PATCH /sons/${ID_SON}`]: () =>
          probleme("adresse-deja-prise", 409, [
            { pointer: "#/slug", detail: "Cette adresse est déjà prise." },
          ]),
      }),
    );

    await fireEvent.submit(await screen.findByRole("form", { name: "Infos de « Nuit blanche »" }));

    expect(await screen.findByText("Cette adresse est déjà prise.")).toBeDefined();
    expect(screen.getByLabelText("Adresse publique du son").getAttribute("aria-invalid")).toBe(
      "true",
    );
  });
});

describe("Écran 9 : modifier un son et ses versions", () => {
  function versions(): VersionListee[] {
    return [
      {
        id: ID_PRINCIPALE,
        libelle: "Version principale",
        principale: true,
        dureeMs: 192_000,
        statut: "pret",
      },
      { id: ID_MIX2, libelle: "Mix 2", principale: false, dureeMs: 192_400, statut: "pret" },
      { id: ID_MIX3, libelle: "Mix 3", principale: false, dureeMs: 191_800, statut: "echec" },
    ];
  }

  function apiSon(surcharges: ApiSimulee = {}): ApiSimulee {
    return avecCompte({
      [`GET /sons/${ID_SON}`]: () => ({ statut: 200, corps: sonDetaille() }),
      [`GET /sons/${ID_SON}/versions`]: () => ({ statut: 200, corps: { elements: versions() } }),
      ...surcharges,
    });
  }

  async function ouvrirVersions(): Promise<void> {
    await fireEvent.mouseDown(await screen.findByRole("tab", { name: /Versions/u }), {
      button: 0,
    });
    await screen.findByRole("heading", { name: "Mix 2" });
  }

  it("montre le son et ses infos, puis ses versions dans un onglet", async () => {
    await monterApplication(`/sons/${ID_SON}`, apiSon());

    expect(await screen.findByRole("heading", { level: 1, name: "Nuit blanche" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Infos" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByLabelText("Titre du son (obligatoire)")).toBeDefined();

    await ouvrirVersions();
    expect(screen.getByText("Version principale", { selector: "span" })).toBeDefined();
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Monter « Mix 2 »" }).disabled,
    ).toBe(true);
  });

  it("définit une autre version comme principale", async () => {
    const corps: unknown[] = [];
    await monterApplication(
      `/sons/${ID_SON}`,
      apiSon({
        [`PATCH /sons/${ID_SON}`]: async (requete) => {
          corps.push(await requete.json());
          return { statut: 200, corps: sonDetaille({ versionPrincipaleId: ID_MIX2 }) };
        },
      }),
    );
    await ouvrirVersions();

    await fireEvent.click(
      screen.getByRole("button", { name: "Définir comme principale « Mix 2 »" }),
    );

    await waitFor(() => {
      expect(corps).toEqual([{ versionPrincipaleId: ID_MIX2 }]);
    });
  });

  it("demande confirmation avant de supprimer une version", async () => {
    let supprimee = false;
    await monterApplication(
      `/sons/${ID_SON}`,
      apiSon({
        [`DELETE /versions/${ID_MIX2}`]: () => {
          supprimee = true;
          return { statut: 204 };
        },
      }),
    );
    await ouvrirVersions();

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer « Mix 2 »" }));
    const confirmation = screen.getByRole("group", { name: "Supprimer « Mix 2 » ?" });
    await fireEvent.click(
      within(confirmation).getByRole("button", { name: "Supprimer la version" }),
    );

    await waitFor(() => {
      expect(supprimee).toBe(true);
    });
  });

  it("explique un remplacement refusé (R7) sur la version concernée", async () => {
    await monterApplication(
      `/sons/${ID_SON}`,
      apiSon({
        [`PUT /versions/${ID_MIX2}/audio`]: () => probleme("audio-deja-ecoute", 409),
      }),
    );
    await ouvrirVersions();

    await choisirFichiers(screen.getByLabelText("Remplacer le fichier de « Mix 2 »"), [
      wav("mix2.wav"),
    ]);

    expect((await screen.findByRole("alert")).textContent).toContain("Détail audio-deja-ecoute.");
  });

  it("renomme une version et en déplace l'ordre", async () => {
    const appels: unknown[] = [];
    await monterApplication(
      `/sons/${ID_SON}`,
      apiSon({
        [`PATCH /versions/${ID_MIX2}`]: async (requete) => {
          appels.push(await requete.json());
          return { statut: 200, corps: {} };
        },
        [`PUT /sons/${ID_SON}/ordre-versions`]: async (requete) => {
          appels.push(await requete.json());
          return { statut: 200, corps: { elements: versions() } };
        },
      }),
    );
    await ouvrirVersions();

    await fireEvent.click(screen.getByRole("button", { name: "Renommer « Mix 2 »" }));
    await fireEvent.update(screen.getByLabelText("Nouveau nom de la version"), "Mix radio");
    await fireEvent.submit(screen.getByRole("form", { name: "Renommer « Mix 2 »" }));
    await waitFor(() => {
      expect(appels).toEqual([{ libelle: "Mix radio" }]);
    });

    await fireEvent.click(screen.getByRole("button", { name: "Descendre « Mix 2 »" }));
    await waitFor(() => {
      expect(appels[1]).toEqual({ versions: [ID_PRINCIPALE, ID_MIX3, ID_MIX2] });
    });
  });

  it("retire la version créée quand son fichier est refusé (R5)", async () => {
    let retiree = false;
    await monterApplication(
      `/sons/${ID_SON}`,
      apiSon({
        [`POST /sons/${ID_SON}/versions`]: () => ({
          statut: 201,
          corps: {
            id: "v_01m9fhpmnxen99ac0qmjxvr9d9",
            libelle: "Mix 3",
            principale: false,
            statut: "attente_audio",
            liens: {},
          },
        }),
        ["PUT /versions/v_01m9fhpmnxen99ac0qmjxvr9d9/audio"]: () =>
          probleme("duree-incompatible", 422),
        ["DELETE /versions/v_01m9fhpmnxen99ac0qmjxvr9d9"]: () => {
          retiree = true;
          return { statut: 204 };
        },
      }),
    );
    await ouvrirVersions();

    const formulaire = screen.getByRole("form", { name: "Ajouter une version" });
    await fireEvent.submit(formulaire);
    expect(within(formulaire).getByRole("alert").textContent).toContain(
      "Un nom de 1 à 60 caractères.",
    );

    await fireEvent.update(within(formulaire).getByLabelText("Nom de la version"), "Mix 3");
    await choisirFichiers(within(formulaire).getByLabelText("Fichier du mix"), [wav("mix3.wav")]);
    await fireEvent.submit(formulaire);

    await waitFor(() => {
      expect(within(formulaire).getByRole("alert").textContent).toContain(
        "Détail duree-incompatible.",
      );
    });
    expect(retiree).toBe(true);
  });

  it("supprime le son après confirmation et revient à la liste", async () => {
    const { routeur } = await monterApplication(
      `/sons/${ID_SON}`,
      apiSon({
        [`DELETE /sons/${ID_SON}`]: () => ({ statut: 204 }),
        "GET /sons": () => liste([]),
      }),
    );

    await fireEvent.click(await screen.findByRole("button", { name: "Supprimer le son" }));
    await fireEvent.click(screen.getByRole("button", { name: "Supprimer définitivement" }));

    await waitFor(() => {
      expect(routeur.currentRoute.value.path).toBe("/sons");
    });
  });

  it("refuse une pochette qui n’est ni JPG, ni PNG, ni WebP", async () => {
    await monterApplication(`/sons/${ID_SON}`, apiSon());

    const champ = await screen.findByLabelText("Importer une image");
    await choisirFichiers(champ, [new File(["x"], "pochette.gif", { type: "image/gif" })]);

    const message = document.getElementById(champ.getAttribute("aria-describedby") ?? "");
    expect(message?.textContent).toBe("Format non pris en charge : JPG, PNG ou WebP.");
  });

  it("annonce un son introuvable", async () => {
    await monterApplication(
      `/sons/${ID_SON}`,
      avecCompte({
        [`GET /sons/${ID_SON}`]: () => probleme("ressource-introuvable", 404),
      }),
    );

    expect(await screen.findByRole("heading", { name: "Son introuvable" })).toBeDefined();
  });
});
