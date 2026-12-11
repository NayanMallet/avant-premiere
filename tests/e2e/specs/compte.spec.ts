import { expect, test } from "@playwright/test";

import { adresseUnique, inscrireArtiste, MOT_DE_PASSE, verifierAccessibilite } from "./outils.js";

test.describe("Écrans 15 et 15 bis : compte", () => {
  test("la connexion et l'inscription passent axe, dans les deux thèmes", async ({ page }) => {
    await page.goto("/connexion");
    await expect(page.getByRole("heading", { name: "Connexion" })).toBeVisible();
    await verifierAccessibilite(page, "Connexion (sombre)");

    await page.getByRole("button", { name: "Passer en mode clair" }).click();
    await verifierAccessibilite(page, "Connexion (clair)");

    await page.getByRole("button", { name: "Créer un compte" }).click();
    await verifierAccessibilite(page, "Inscription");

    await page.locator('form[aria-label="Créer un compte"] button[type="submit"]').click();
    await expect(page.getByText("Indique ton nom d'artiste.")).toBeVisible();
    await verifierAccessibilite(page, "Inscription, erreurs");
  });

  test("un artiste s'inscrit, se déconnecte puis se reconnecte", async ({ page }) => {
    const email = adresseUnique("compte");
    await inscrireArtiste(page, "Nayan", email);
    await expect(page.getByRole("heading", { name: "Bonjour, Nayan." })).toBeVisible();
    // Accueil d'un studio vide : trois premiers pas, aucun encore fait.
    await expect(page.getByText("0 sur 3 faits.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Importer des sons" })).toBeVisible();
    await verifierAccessibilite(page, "Studio");

    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await page.waitForURL("**/connexion");

    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE);
    await page
      .getByRole("form", { name: "Se connecter" })
      .getByRole("button", { name: "Se connecter" })
      .click();
    await page.waitForURL("**/studio");
  });
});
