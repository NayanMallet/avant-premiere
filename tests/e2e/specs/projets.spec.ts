import { expect, test } from "@playwright/test";

import {
  adresseUnique,
  inscrireArtiste,
  PNG,
  sonAvecDeuxVersions,
  verifierAccessibilite,
} from "./outils.js";

test.describe("Écrans 10, 2, 5 et 3 : projet, tracklist, partage et statistiques", () => {
  test("l'artiste compose un EP, retient un son, valide la tracklist puis lit les stats", async ({
    page,
    browser,
  }) => {
    test.setTimeout(150_000);
    await inscrireArtiste(page, "Nayan", adresseUnique("projets"));
    await sonAvecDeuxVersions(page, "Nocturne");

    // Écran 10 : un nouveau projet qui embarque le son.
    await page.getByRole("link", { name: "Fermer : Modifier le son" }).click();
    await page.getByRole("link", { name: "Projets", exact: true }).click();
    await expect(page.getByText(/Aucun projet pour l’instant/u)).toBeVisible();
    await verifierAccessibilite(page, "Projets, vide");
    await page.getByRole("link", { name: "Nouveau projet" }).click();
    await page.getByLabel("Titre du projet (obligatoire)").fill("Avant l’aube");
    await page.getByLabel("Places dans la tracklist").fill("4");
    await page.getByRole("button", { name: "Ajouter « Nocturne »" }).click();
    await expect(
      page.getByRole("button", { name: "Retirer « Nocturne » du projet" }),
    ).toBeVisible();
    await verifierAccessibilite(page, "Nouveau projet");
    // La pochette se recadre avant l'envoi, puis part avec le projet.
    await page.getByLabel("Importer une image").setInputFiles({
      name: "pochette.png",
      mimeType: "image/png",
      buffer: PNG,
    });
    await page
      .getByRole("dialog", { name: "Recadrer la pochette du projet" })
      .getByRole("button", { name: "Valider le cadrage" })
      .click();
    const pochette = page.waitForResponse((r) => r.url().endsWith("/pochette"));
    await page.getByRole("button", { name: "Enregistrer le projet" }).click();
    expect((await pochette).status()).toBe(200);

    // Écran 2 : le tableau de bord, la décision, puis le verrou (R8).
    await expect(page.getByRole("heading", { level: 1, name: "Avant l’aube" })).toBeVisible();
    await expect(page.getByText("Pas encore assez d’écoutes pour conclure.")).toBeVisible();
    await verifierAccessibilite(page, "Tableau de bord du projet");
    await page.getByRole("combobox", { name: "Décision pour Nocturne" }).selectOption("retenu");
    const tracklist = page.getByRole("region", { name: /Tracklist/u });
    const ordre = tracklist.getByRole("list", { name: "Ordre de la tracklist" });
    await expect(
      ordre.getByRole("button", { name: "Retirer « Nocturne » de la tracklist" }),
    ).toBeVisible();
    await tracklist.getByRole("button", { name: "Valider la tracklist" }).click();
    await expect(tracklist.getByRole("button", { name: "Déverrouiller" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Décision pour Nocturne" })).toBeDisabled();
    await verifierAccessibilite(page, "Tracklist validée");

    // Écran 5 : l'artiste partage le projet entier ; un proche l'écoute dans l'ordre.
    await page.getByRole("link", { name: "Partager « Avant l’aube »" }).click();
    const partager = page.getByRole("dialog", { name: "Créer un partage" });
    await partager.getByRole("button", { name: "Créer le lien" }).click();
    const url = await partager.getByRole("textbox", { name: "Lien de partage créé" }).inputValue();
    await partager.getByRole("button", { name: "Fermer" }).click();
    const proche = await (await browser.newContext({ locale: "fr-FR" })).newPage();
    await proche.goto(url);
    await expect(proche.getByRole("heading", { level: 1, name: "Avant l’aube" })).toBeVisible();
    await expect(proche.getByRole("list").getByRole("listitem")).toHaveCount(1);
    await verifierAccessibilite(proche, "Projet partagé");
    await proche.getByRole("button", { name: "Tout écouter dans l’ordre" }).click();
    await expect(proche.getByRole("heading", { level: 2, name: "Nocturne" })).toBeVisible();
    await expect(proche.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
    await verifierAccessibilite(proche, "Projet partagé, en lecture");
    await proche.waitForTimeout(2_000);
    await proche.getByRole("button", { name: "Pause", exact: true }).click();
    await proche.close();

    // La stat remonte à l'écran 3.
    await page.getByRole("link", { name: "Sons", exact: true }).click();
    await page.getByRole("link", { name: "Statistiques de « Nocturne »" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Nocturne" })).toBeVisible();
    const tuile = page
      .getByRole("term")
      .filter({ hasText: /^Écoutes$/u })
      .first();
    await expect(tuile.locator("xpath=following-sibling::dd[1]")).toHaveText("1");
    await expect(page.getByRole("region", { name: "Comparer les versions" })).toBeVisible();
    await verifierAccessibilite(page, "Statistiques du son");
  });
});
