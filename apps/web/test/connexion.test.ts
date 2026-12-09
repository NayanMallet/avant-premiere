import { fireEvent, screen, waitFor } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication, probleme, SANS_SESSION, SESSION } from "./outils";

import type { ApiSimulee } from "./outils";

/** API d'une personne sans session, qui se connecte avec le bon mot de passe. */
function apiConnexion(): ApiSimulee {
  let connecte = false;
  return {
    "GET /comptes/moi": () =>
      connecte ? { statut: 200, corps: COMPTE } : SANS_SESSION(new Request("http://x")),
    "POST /sessions": async (requete) => {
      const corps = (await requete.json()) as { motDePasse: string };
      if (corps.motDePasse !== "correct-horse-battery")
        return probleme("identifiants-invalides", 401);
      connecte = true;
      return { statut: 201, corps: SESSION };
    },
  };
}

describe("Écran 15 : connexion", () => {
  it("renvoie vers la connexion sans session, en gardant la destination", async () => {
    const { routeur } = await monterApplication("/studio", apiConnexion());

    expect(routeur.currentRoute.value.fullPath).toBe("/connexion?suite=/studio");
    expect(await screen.findByRole("heading", { name: "Connexion" })).toBeDefined();
    expect(document.title).toBe("Connexion · Avant-première");
  });

  it("relie chaque champ à son étiquette et signale les champs vides", async () => {
    await monterApplication("/connexion", apiConnexion());

    const email = await screen.findByLabelText("Adresse e-mail");
    const motDePasse = screen.getByLabelText("Mot de passe");

    await fireEvent.submit(screen.getByRole("form", { name: "Se connecter" }));

    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(motDePasse.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Indique ton adresse e-mail.")).toBeDefined();
    expect(screen.getByText("Indique ton mot de passe.")).toBeDefined();
    expect(document.activeElement).toBe(email);
  });

  it("affiche le refus de l'API sans dire quel identifiant est faux", async () => {
    await monterApplication("/connexion", apiConnexion());

    await fireEvent.update(await screen.findByLabelText("Adresse e-mail"), COMPTE.email);
    await fireEvent.update(screen.getByLabelText("Mot de passe"), "mauvais-mot-de-passe");
    await fireEvent.submit(screen.getByRole("form", { name: "Se connecter" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Détail identifiants-invalides.",
    );
  });

  it("ouvre le studio après une connexion réussie", async () => {
    const { routeur } = await monterApplication("/connexion?suite=/studio", apiConnexion());

    await fireEvent.update(await screen.findByLabelText("Adresse e-mail"), COMPTE.email);
    await fireEvent.update(screen.getByLabelText("Mot de passe"), "correct-horse-battery");
    await fireEvent.submit(screen.getByRole("form", { name: "Se connecter" }));

    expect(
      await screen.findByRole("heading", { name: `Bonjour, ${COMPTE.prenom}.` }),
    ).toBeDefined();
    expect(routeur.currentRoute.value.path).toBe("/studio");
  });

  it("refuse une destination externe après connexion", async () => {
    const { routeur } = await monterApplication(
      "/connexion?suite=//pirate.example",
      apiConnexion(),
    );

    await fireEvent.update(await screen.findByLabelText("Adresse e-mail"), COMPTE.email);
    await fireEvent.update(screen.getByLabelText("Mot de passe"), "correct-horse-battery");
    await fireEvent.submit(screen.getByRole("form", { name: "Se connecter" }));

    await waitFor(() => {
      expect(routeur.currentRoute.value.path).toBe("/studio");
    });
  });

  it("montre et masque le mot de passe", async () => {
    await monterApplication("/connexion", apiConnexion());
    const champ = await screen.findByLabelText("Mot de passe");
    const bascule = screen.getByRole("button", { name: "Afficher le mot de passe" });

    await fireEvent.click(bascule);

    expect(champ.getAttribute("type")).toBe("text");
    expect(bascule.getAttribute("aria-pressed")).toBe("true");
  });

  it("annonce une API injoignable", async () => {
    await monterApplication("/connexion", {
      "GET /comptes/moi": SANS_SESSION,
      "POST /sessions": () => Promise.reject(new TypeError("Failed to fetch")),
    });

    await fireEvent.update(await screen.findByLabelText("Adresse e-mail"), COMPTE.email);
    await fireEvent.update(screen.getByLabelText("Mot de passe"), "correct-horse-battery");
    await fireEvent.submit(screen.getByRole("form", { name: "Se connecter" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Impossible de joindre Avant-première",
    );
  });
});

describe("Session ouverte", () => {
  const apiConnecte: ApiSimulee = {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    "DELETE /sessions/courante": () => ({ statut: 204 }),
  };

  it("envoie une personne connectée de la connexion vers son studio", async () => {
    const { routeur } = await monterApplication("/connexion", apiConnecte);

    expect(routeur.currentRoute.value.path).toBe("/studio");
  });

  it("ferme la session et revient à la connexion", async () => {
    const api: ApiSimulee = { ...apiConnecte };
    const { routeur } = await monterApplication("/", api);
    await screen.findByRole("heading", { name: `Bonjour, ${COMPTE.prenom}.` });
    api["GET /comptes/moi"] = SANS_SESSION;

    await fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));

    await waitFor(() => {
      expect(routeur.currentRoute.value.path).toBe("/connexion");
    });
  });

  it("laisse passer une erreur inattendue de la garde", async () => {
    const api: ApiSimulee = { "GET /comptes/moi": () => probleme("erreur-interne", 500) };

    await expect(monterApplication("/studio", api)).rejects.toMatchObject({
      slug: "erreur-interne",
      statut: 500,
    });
  });
});

describe("Page introuvable", () => {
  it("propose de revenir à la connexion", async () => {
    await monterApplication("/nulle-part", {});

    expect(screen.getByRole("heading", { name: "Page introuvable" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Aller à la connexion" }).getAttribute("href")).toBe(
      "/connexion",
    );
  });
});
