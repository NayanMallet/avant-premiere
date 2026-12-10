import { fireEvent, screen, waitFor } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication, probleme, SANS_SESSION, SESSION } from "./outils";

describe("Mot de passe oublié : lien de connexion", () => {
  it("reprend l'adresse saisie et confirme l'envoi sans dire si le compte existe", async () => {
    const recus: unknown[] = [];
    await monterApplication("/connexion", {
      "GET /comptes/moi": SANS_SESSION,
      "POST /sessions/liens": async (requete) => {
        recus.push(await requete.json());
        return { statut: 202 };
      },
    });
    await fireEvent.update(await screen.findByLabelText("Adresse e-mail"), COMPTE.email);

    await fireEvent.click(screen.getByRole("button", { name: "Mot de passe oublié ?" }));
    expect(screen.getByRole("heading", { name: "Mot de passe oublié" })).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>("Adresse e-mail").value).toBe(COMPTE.email);
    await fireEvent.submit(screen.getByRole("form", { name: "Recevoir un lien de connexion" }));

    expect(await screen.findByRole("heading", { name: "Lien envoyé." })).toBeDefined();
    expect(screen.getAllByText(/Si un compte existe pour lea@exemple\.fr/u).length).toBeGreaterThan(
      0,
    );
    expect(recus).toEqual([{ email: COMPTE.email }]);
  });

  it("demande une adresse valide et permet de revenir", async () => {
    await monterApplication("/connexion?vue=lien", { "GET /comptes/moi": SANS_SESSION });
    await screen.findByRole("heading", { name: "Mot de passe oublié" });

    await fireEvent.submit(screen.getByRole("form", { name: "Recevoir un lien de connexion" }));
    expect(screen.getByText("Indique ton adresse e-mail.")).toBeDefined();

    await fireEvent.click(screen.getByRole("button", { name: "Retour" }));
    expect(screen.getByRole("heading", { name: "Connexion" })).toBeDefined();
  });

  it("affiche un refus de l'API", async () => {
    await monterApplication("/connexion?vue=lien", {
      "GET /comptes/moi": SANS_SESSION,
      "POST /sessions/liens": () => probleme("trop-de-requetes", 429),
    });
    await fireEvent.update(await screen.findByLabelText("Adresse e-mail"), COMPTE.email);

    await fireEvent.submit(screen.getByRole("form", { name: "Recevoir un lien de connexion" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Trop d'essais d'un coup.");
  });
});

describe("Ouverture d'un lien de connexion", () => {
  it("ouvre la session puis le studio", async () => {
    let connecte = false;
    const { routeur } = await monterApplication("/connexion/lien/jeton-valide", {
      "POST /sessions/liens/jeton-valide": () => {
        connecte = true;
        return { statut: 201, corps: SESSION };
      },
      "GET /comptes/moi": () =>
        connecte ? { statut: 200, corps: COMPTE } : probleme("non-authentifie", 401),
    });

    await waitFor(() => {
      expect(routeur.currentRoute.value.path).toBe("/studio");
    });
  });

  it("explique un lien expiré et propose d'en recevoir un autre", async () => {
    await monterApplication("/connexion/lien/jeton-perime", {
      "POST /sessions/liens/jeton-perime": () => probleme("lien-expire", 410),
    });

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Ce lien a expiré ou a déjà servi.",
    );
    expect(
      screen.getByRole("link", { name: "Recevoir un nouveau lien" }).getAttribute("href"),
    ).toBe("/connexion?vue=lien");
  });

  it("affiche toute autre erreur avec le détail de l'API", async () => {
    await monterApplication("/connexion/lien/jeton", {
      "POST /sessions/liens/jeton": () => probleme("erreur-interne", 500),
    });

    expect((await screen.findByRole("alert")).textContent).toContain("Détail erreur-interne.");
  });
});
