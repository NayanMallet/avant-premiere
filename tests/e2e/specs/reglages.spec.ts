import { expect, test } from "@playwright/test";

import {
  adresseUnique,
  inscrireArtiste,
  lienRecu,
  MOT_DE_PASSE,
  verifierAccessibilite,
} from "./outils.js";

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

  test("l'artiste change d'adresse par le lien reçu, puis de mot de passe", async ({ page }) => {
    await inscrireArtiste(page, "Nayan", adresseUnique("adresse"));
    await page.getByRole("link", { name: "Réglages" }).click();

    const neuve = adresseUnique("neuve");
    await page.getByRole("button", { name: "Modifier" }).click();
    await page.getByLabel("Nouvelle adresse e-mail").fill(neuve);
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText(`en attente de confirmation pour ${neuve}`)).toBeVisible();

    await page.goto(await lienRecu(neuve, "/confirmer-email/"));
    await expect(page.getByRole("heading", { level: 1, name: "Adresse confirmée" })).toBeVisible();
    await verifierAccessibilite(page, "Adresse confirmée");
    await page.getByRole("link", { name: "Retour aux réglages" }).click();
    await expect(page.getByText(neuve, { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Changer le mot de passe" }).click();
    await page.getByLabel("Mot de passe actuel").fill("pas le bon du tout");
    await page.getByLabel("Nouveau mot de passe").fill("une toute nouvelle phrase");
    await page.getByRole("button", { name: "Changer le mot de passe" }).click();
    await expect(page.getByLabel("Mot de passe actuel")).toHaveAttribute("aria-invalid", "true");
    await verifierAccessibilite(page, "Mot de passe incorrect");
    await page.getByLabel("Mot de passe actuel").fill(MOT_DE_PASSE);
    await page.getByRole("button", { name: "Changer le mot de passe" }).click();
    await expect(
      page.getByText("Changé. Tes autres appareils sont déconnectés.", { exact: true }),
    ).toBeVisible();
  });
});

test.describe("Écran 12 : données et compte (R17)", () => {
  test("l'artiste exporte ses données par le lien reçu, puis programme et annule la suppression", async ({
    page,
  }) => {
    const adresse = adresseUnique("donnees");
    await inscrireArtiste(page, "Nayan", adresse);
    await page.getByRole("link", { name: "Réglages" }).click();

    await page.getByRole("button", { name: "Préparer l’export" }).click();
    await expect(page.getByRole("button", { name: "Export en préparation…" })).toBeVisible();
    await page.goto(await lienRecu(adresse, "/reglages?export="));
    const archive = page.getByRole("link", { name: "Télécharger l’archive" });
    await expect(archive).toBeVisible();
    await verifierAccessibilite(page, "Export prêt");
    const reponse = await page.request.get((await archive.getAttribute("href")) ?? "");
    expect(reponse.ok()).toBe(true);
    // Un ZIP commence par la signature « PK\x03\x04 ».
    expect((await reponse.body()).subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 3, 4]));

    await page.getByRole("button", { name: "Supprimer mon compte" }).click();
    await page.getByLabel("Pour confirmer, écris SUPPRIMER").fill("SUPPRIMER");
    await verifierAccessibilite(page, "Confirmation de suppression");
    await page.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByText(/Suppression programmée le/u)).toBeVisible();
    await page.getByRole("button", { name: "Annuler la suppression" }).click();
    await expect(page.getByRole("button", { name: "Supprimer mon compte" })).toBeVisible();
  });
});
