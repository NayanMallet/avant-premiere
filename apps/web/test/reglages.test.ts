import { fireEvent, screen, waitFor } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { expirationDepuisJours } from "@/features/partages/format";
import { tailleLisible } from "@/features/reglages/octets";
import { depuisOption, versOption } from "@/features/reglages/options";

import { COMPTE, monterApplication, probleme } from "./outils";

import type { ApiSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

type Preferences = components["schemas"]["Preferences"];
type Notifications = components["schemas"]["PreferencesNotifications"];

const PREFERENCES: Preferences = {
  nouveauxSons: {
    visibilite: "privee",
    commentairesAutorises: true,
    votesAutorises: true,
    telechargementAutorise: false,
    qualiteStudio: true,
    genre: null,
  },
  partages: { expirationJours: 7, ecoutesMax: 50, anonymatAutorise: true, aveugle: true },
};

const AUCUN = { email: false, telephone: false };
const NOTIFICATIONS: Notifications = {
  evenements: {
    nouveauCommentaire: { email: true, telephone: false },
    nouveauVote: AUCUN,
    demandeDeLien: { email: true, telephone: false },
    premiereEcoute: AUCUN,
    lienBientotExpire: { email: true, telephone: false },
    resumeHebdomadaire: { email: true, telephone: false },
  },
  heuresCalmes: { debut: "22:00", fin: "08:00" },
};

function api() {
  const envois = { preferences: [] as Preferences[], notifications: [] as Notifications[] };
  const routes: ApiSimulee = {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    "GET /comptes/moi/preferences": () => ({
      statut: 200,
      corps: envois.preferences.at(-1) ?? PREFERENCES,
    }),
    "PUT /comptes/moi/preferences": async (requete) => {
      const corps = (await requete.json()) as Preferences;
      envois.preferences.push(corps);
      return { statut: 200, corps };
    },
    "GET /comptes/moi/preferences-notifications": () => ({
      statut: 200,
      corps: envois.notifications.at(-1) ?? NOTIFICATIONS,
    }),
    "GET /comptes/moi/stockage": () => ({
      statut: 200,
      corps: {
        utiliseOctets: 2_254_857_830,
        limiteOctets: 5 * 1024 ** 3,
        detail: { originaux: 1_717_986_918, versions: 429_496_730, pochettes: 107_374_182 },
      },
    }),
    "PUT /comptes/moi/preferences-notifications": async (requete) => {
      const corps = (await requete.json()) as Notifications;
      envois.notifications.push(corps);
      return { statut: 200, corps };
    },
  };
  return { routes, envois };
}

describe("écran 12 : réglages", () => {
  it("enregistre chaque changement tout de suite, l'objet entier", async () => {
    const { routes, envois } = api();
    await monterApplication("/reglages", routes);

    const telechargement = await screen.findByRole("switch", { name: "Téléchargement" });
    expect(telechargement.getAttribute("aria-checked")).toBe("false");
    await fireEvent.click(telechargement);
    await waitFor(() => {
      expect(envois.preferences).toHaveLength(1);
    });
    expect(envois.preferences[0]?.nouveauxSons).toMatchObject({
      telechargementAutorise: true,
      commentairesAutorises: true,
    });

    await fireEvent.update(screen.getByLabelText("Expiration des liens"), "aucun");
    await waitFor(() => {
      expect(envois.preferences).toHaveLength(2);
    });
    expect(envois.preferences[1]?.partages).toMatchObject({
      expirationJours: null,
      ecoutesMax: 50,
    });
    expect(envois.preferences[1]?.nouveauxSons.telechargementAutorise).toBe(true);

    await fireEvent.update(screen.getByLabelText("Genre par défaut"), "rap");
    await waitFor(() => {
      expect(envois.preferences.at(-1)?.nouveauxSons.genre).toBe("rap");
    });
  });

  it("règle les notifications par canal et les heures calmes", async () => {
    const { routes, envois } = api();
    await monterApplication("/reglages", routes);

    await fireEvent.click(await screen.findByLabelText("Nouveau vote, sur le téléphone"));
    await waitFor(() => {
      expect(envois.notifications.at(-1)?.evenements.nouveauVote).toEqual({
        email: false,
        telephone: true,
      });
    });

    await fireEvent.change(screen.getByLabelText("Début des heures calmes"), {
      target: { value: "23:30" },
    });
    await waitFor(() => {
      expect(envois.notifications.at(-1)?.heuresCalmes).toEqual({ debut: "23:30", fin: "08:00" });
    });

    await fireEvent.click(screen.getByRole("switch", { name: "Heures calmes" }));
    await waitFor(() => {
      expect(envois.notifications.at(-1)?.heuresCalmes).toBeNull();
    });
    expect(screen.queryByLabelText("Début des heures calmes")).toBeNull();
  });

  it("montre la jauge de stockage et sa répartition", async () => {
    await monterApplication("/reglages", api().routes);
    const jauge = await screen.findByRole("meter", { name: "Espace utilisé" });
    expect(jauge.getAttribute("aria-valuenow")).toBe("42");
    expect(screen.getByText("Sons originaux · 1,6 Go")).toBeTruthy();
    expect(screen.getByText(/utilisés sur 5 Go/u)).toBeTruthy();
  });

  it("traduit les durées et les écoutes entre listes et préférences", () => {
    expect(versOption(null)).toBe("aucun");
    expect(depuisOption("aucun")).toBeNull();
    expect(depuisOption("30")).toBe(30);
    expect(expirationDepuisJours(null)).toBe("jamais");
    expect(expirationDepuisJours(90)).toBe("90j");
    expect(expirationDepuisJours(12)).toBe("7j");
    expect(tailleLisible(0)).toBe("0 octets");
    expect(tailleLisible(327_680)).toBe("320 Ko");
  });
});

describe("écran 12 : compte", () => {
  it("envoie le lien de confirmation à la nouvelle adresse, sans changer l'actuelle", async () => {
    const { routes } = api();
    const envois: unknown[] = [];
    routes["POST /comptes/moi/email"] = async (requete) => {
      envois.push(await requete.json());
      return { statut: 202 };
    };
    await monterApplication("/reglages", routes);

    await fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
    await fireEvent.update(screen.getByLabelText("Nouvelle adresse e-mail"), "Neuve@Exemple.fr");
    await fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(
      await screen.findByText(/en attente de confirmation pour neuve@exemple\.fr/u),
    ).toBeTruthy();
    expect(envois).toEqual([{ nouvelEmail: "Neuve@Exemple.fr" }]);
  });

  it("signale un mot de passe actuel incorrect sur son champ", async () => {
    const { routes } = api();
    routes["PUT /comptes/moi/mot-de-passe"] = () => probleme("mot-de-passe-incorrect", 422);
    await monterApplication("/reglages", routes);

    await fireEvent.click(await screen.findByRole("button", { name: "Changer le mot de passe" }));
    await fireEvent.update(screen.getByLabelText("Mot de passe actuel"), "pas le bon du tout");
    await fireEvent.update(screen.getByLabelText("Nouveau mot de passe"), "une autre phrase");
    await fireEvent.submit(screen.getByRole("form", { name: "Changer le mot de passe" }));

    await waitFor(() => {
      expect(screen.getByLabelText("Mot de passe actuel").getAttribute("aria-invalid")).toBe(
        "true",
      );
    });
  });

  it("change de mot de passe et le dit", async () => {
    const { routes } = api();
    routes["PUT /comptes/moi/mot-de-passe"] = () => ({ statut: 204 });
    await monterApplication("/reglages", routes);

    await fireEvent.click(await screen.findByRole("button", { name: "Changer le mot de passe" }));
    await fireEvent.update(screen.getByLabelText("Mot de passe actuel"), "une phrase de passe");
    await fireEvent.update(screen.getByLabelText("Nouveau mot de passe"), "une autre phrase");
    await fireEvent.submit(screen.getByRole("form", { name: "Changer le mot de passe" }));

    expect(await screen.findByText(/Tes autres appareils sont déconnectés/u)).toBeTruthy();
  });
});

describe("ligne 10 : confirmer la nouvelle adresse", () => {
  it("confirme l'adresse à l'ouverture du lien", async () => {
    await monterApplication("/confirmer-email/abc", {
      "POST /confirmations-email/abc": () => ({ statut: 204 }),
    });
    expect(await screen.findByRole("heading", { name: "Adresse confirmée" })).toBeTruthy();
  });

  it("explique un lien périmé", async () => {
    await monterApplication("/confirmer-email/abc", {
      "POST /confirmations-email/abc": () => probleme("lien-expire", 410),
    });
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("Ce lien a expiré") as string,
    );
  });
});

describe("écran 12 : données et compte (lignes 17 à 20)", () => {
  const EXPORT = "x_01jfq8m4w6x2t9r3k5n7p00004";

  it("prépare l'export, puis propose l'archive quand elle est prête", async () => {
    const { routes } = api();
    let lectures = 0;
    routes["POST /comptes/moi/exports"] = () => ({
      statut: 202,
      corps: { id: EXPORT, statut: "en_preparation" },
    });
    routes[`GET /exports/${EXPORT}`] = () => {
      lectures += 1;
      return lectures === 1
        ? { statut: 200, corps: { id: EXPORT, statut: "en_preparation" } }
        : {
            statut: 200,
            corps: {
              id: EXPORT,
              statut: "pret",
              url: "https://stockage.test/archive.zip",
              expireLe: "2026-12-17T09:00:00Z",
            },
          };
    };
    await monterApplication("/reglages", routes);

    await fireEvent.click(await screen.findByRole("button", { name: "Préparer l’export" }));
    expect(await screen.findByRole("button", { name: "Export en préparation…" })).toBeTruthy();
    const lien = await screen.findByRole(
      "link",
      { name: "Télécharger l’archive" },
      { timeout: 4000 },
    );
    expect(lien.getAttribute("href")).toBe("https://stockage.test/archive.zip");
    expect(screen.getByText(/prête jusqu’au 17 décembre 2026/u)).toBeTruthy();
  });

  it("ne supprime qu'après SUPPRIMER, puis propose d'annuler", async () => {
    const { routes } = api();
    let suppression: string | null = null;
    routes["GET /comptes/moi"] = () => ({
      statut: 200,
      corps: { ...COMPTE, suppressionPrevueLe: suppression },
    });
    routes["POST /comptes/moi/suppression"] = () => {
      suppression = "2027-01-09T10:00:00Z";
      return {
        statut: 202,
        corps: { demandeeLe: "2026-12-10T10:00:00Z", effectiveLe: suppression },
      };
    };
    routes["DELETE /comptes/moi/suppression"] = () => {
      suppression = null;
      return { statut: 204 };
    };
    await monterApplication("/reglages", routes);

    await fireEvent.click(await screen.findByRole("button", { name: "Supprimer mon compte" }));
    const champ = screen.getByLabelText("Pour confirmer, écris SUPPRIMER");
    const valider = screen.getByRole("button", { name: "Supprimer définitivement" });
    await fireEvent.update(champ, "supprimer");
    expect(valider.getAttribute("aria-disabled")).toBe("true");
    await fireEvent.update(champ, "SUPPRIMER");
    await fireEvent.click(valider);

    expect(await screen.findByText(/Suppression programmée le 9 janvier 2027/u)).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Annuler la suppression" }));
    expect(await screen.findByRole("button", { name: "Supprimer mon compte" })).toBeTruthy();
  });
});
