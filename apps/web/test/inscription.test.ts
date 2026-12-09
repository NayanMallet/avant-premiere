import { fireEvent, screen } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication, probleme, SANS_SESSION, SESSION } from "./outils";

import type { ApiSimulee } from "./outils";

const MOT_DE_PASSE = "correct-horse-battery";

async function ouvrirInscription(api: ApiSimulee): Promise<void> {
  await monterApplication("/connexion?vue=inscription", api);
  await screen.findByRole("heading", { name: "Crée ton compte d’artiste" });
}

async function remplir(): Promise<void> {
  await fireEvent.update(screen.getByLabelText("Nom d’artiste"), COMPTE.prenom);
  await fireEvent.update(screen.getByLabelText("Adresse e-mail"), COMPTE.email);
  await fireEvent.update(screen.getByLabelText("Mot de passe"), MOT_DE_PASSE);
  await fireEvent.click(screen.getByRole("checkbox"));
}

describe("Écran 15 bis : inscription", () => {
  it("bascule entre connexion et inscription par les onglets", async () => {
    await monterApplication("/connexion", { "GET /comptes/moi": SANS_SESSION });
    const onglet = await screen.findByRole("button", { name: "Créer un compte" });

    await fireEvent.click(onglet);

    expect(onglet.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("form", { name: "Créer un compte" })).toBeDefined();
  });

  it("coche la règle du mot de passe au fil de la saisie", async () => {
    await ouvrirInscription({ "GET /comptes/moi": SANS_SESSION });
    const regle = screen.getByRole("list", { name: "Règles du mot de passe" });
    expect(regle.textContent).toContain("pas encore respecté");

    await fireEvent.update(screen.getByLabelText("Mot de passe"), MOT_DE_PASSE);

    expect(regle.textContent).toContain(": respecté");
  });

  it("signale chaque champ invalide avant tout envoi", async () => {
    await ouvrirInscription({ "GET /comptes/moi": SANS_SESSION });

    await fireEvent.update(screen.getByLabelText("Adresse e-mail"), "pas-une-adresse");
    await fireEvent.update(screen.getByLabelText("Mot de passe"), "court");
    await fireEvent.submit(screen.getByRole("form", { name: "Créer un compte" }));

    expect(screen.getByText("Indique ton nom d'artiste.")).toBeDefined();
    expect(screen.getByText("Adresse invalide, par exemple prenom@exemple.fr.")).toBeDefined();
    expect(screen.getByText("12 caractères minimum.")).toBeDefined();
    expect(screen.getByText("Accepte les conditions pour créer ton compte.")).toBeDefined();
    expect(document.activeElement).toBe(screen.getByLabelText("Nom d’artiste"));
  });

  it("crée le compte, ouvre la session et propose le studio", async () => {
    const recus: unknown[] = [];
    await ouvrirInscription({
      "GET /comptes/moi": SANS_SESSION,
      "POST /comptes": async (requete) => {
        recus.push(await requete.json());
        return { statut: 201, corps: COMPTE };
      },
      "POST /sessions": () => ({ statut: 201, corps: SESSION }),
    });
    await remplir();

    await fireEvent.submit(screen.getByRole("form", { name: "Créer un compte" }));

    expect(await screen.findByRole("heading", { name: "Compte créé." })).toBeDefined();
    expect(recus).toEqual([
      { email: COMPTE.email, prenom: COMPTE.prenom, role: "artiste", motDePasse: MOT_DE_PASSE },
    ]);
    expect(
      screen.getByRole("link", { name: "Aller au tableau de bord" }).getAttribute("href"),
    ).toBe("/studio");

    await fireEvent.click(screen.getByRole("button", { name: "Revenir à la connexion" }));
    expect(screen.getByRole("form", { name: "Se connecter" })).toBeDefined();
  });

  it("place les erreurs de l'API sur les champs, le prénom du contrat sur le nom", async () => {
    await ouvrirInscription({
      "GET /comptes/moi": SANS_SESSION,
      "POST /comptes": () =>
        probleme("valeurs-invalides", 422, [
          { pointer: "#/prenom", detail: "Le prénom contient un caractère interdit." },
          { pointer: "#/email", detail: "Cette adresse est déjà utilisée." },
        ]),
    });
    await remplir();

    await fireEvent.submit(screen.getByRole("form", { name: "Créer un compte" }));

    expect(await screen.findByText("Le prénom contient un caractère interdit.")).toBeDefined();
    expect(screen.getByText("Cette adresse est déjà utilisée.")).toBeDefined();
    expect(screen.getByLabelText("Nom d’artiste").getAttribute("aria-invalid")).toBe("true");
  });

  it("affiche un refus général quand aucun champ n'est visé", async () => {
    await ouvrirInscription({
      "GET /comptes/moi": SANS_SESSION,
      "POST /comptes": () => probleme("trop-de-requetes", 429),
    });
    await remplir();

    await fireEvent.submit(screen.getByRole("form", { name: "Créer un compte" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Trop d'essais d'un coup.");
  });
});
