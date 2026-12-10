import { expect, test } from "@playwright/test";

import { adresseUnique, inscrireArtiste, verifierAccessibilite } from "./outils.js";

test.describe("Écran 12 : réglages", () => {
  test("l'artiste règle ses valeurs par défaut et ses notifications, gardées au rechargement", async ({
    page,
  }) => {
    await inscrireArtiste(page, "Nayan", adresseUnique("reglages"));
    await page.getByRole("link", { name: "Réglages" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Réglages" })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Téléchargement" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await verifierAccessibilite(page, "Réglages");

    const enregistre = page.waitForResponse(
      (r) => r.url().endsWith("/comptes/moi/preferences") && r.request().method() === "PUT",
    );
    await page.getByLabel("Genre par défaut").selectOption("rap");
    await enregistre;
    const expiration = page.waitForResponse(
      (r) => r.url().endsWith("/comptes/moi/preferences") && r.request().method() === "PUT",
    );
    await page.getByLabel("Expiration des liens").selectOption({ label: "Jamais" });
    await expiration;
    const notification = page.waitForResponse(
      (r) => r.url().endsWith("/preferences-notifications") && r.request().method() === "PUT",
    );
    await page.getByLabel("Nouveau vote, sur le téléphone").check();
    await notification;

    await page.reload();
    await expect(page.getByLabel("Genre par défaut")).toHaveValue("rap");
    await expect(page.getByLabel("Expiration des liens")).toHaveValue("aucun");
    await expect(page.getByLabel("Nouveau vote, sur le téléphone")).toBeChecked();
    await verifierAccessibilite(page, "Réglages enregistrés");
  });
});
