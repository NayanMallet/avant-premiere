import { expect, test } from "@playwright/test";

import { adresseUnique, inscrireArtiste, verifierAccessibilite, wav } from "./outils.js";

test.describe("Écrans 6 à 9 : importer, compléter et modifier un son", () => {
  test("un WAV importé devient un son prêt, avec une seconde version", async ({ page }) => {
    await inscrireArtiste(page, "Nayan", adresseUnique("sons"));

    // Écran 7 : import d'un fichier (depuis la page Sons), envoyé en flux puis converti par le worker.
    await page.getByRole("link", { name: "Sons", exact: true }).click();
    await page.getByRole("link", { name: "Importer", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Importe tes sons." })).toBeVisible();
    await verifierAccessibilite(page, "Importer");
    await page.getByLabel("Choisir des fichiers").setInputFiles({
      name: "Nuit_blanche.wav",
      mimeType: "audio/wav",
      buffer: wav(6),
    });
    await expect(page.getByText(/Envoyé/u)).toBeVisible();
    await verifierAccessibilite(page, "Importer, fichier envoyé");

    // Écran 8 : infos du son.
    await page.getByRole("button", { name: "Continuer : infos des sons" }).click();
    const titre = page.getByLabel("Titre du son (obligatoire)");
    await expect(titre).toHaveValue("Nuit blanche");
    await verifierAccessibilite(page, "Infos des sons");
    await titre.fill("");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Donne un titre à ton son.")).toBeVisible();
    await expect(titre).toBeFocused();
    await verifierAccessibilite(page, "Infos des sons, erreur");
    await titre.fill("Nuit blanche (démo)");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("C’est enregistré.")).toBeVisible();

    // Écran 6 : la liste, jusqu'à la fin du traitement.
    await page.getByRole("link", { name: "Voir mes sons" }).click();
    const article = page.getByRole("article", { name: "Nuit blanche (démo)" });
    const ecouter = article.getByRole("button", { name: "Écouter « Nuit blanche (démo) »" });
    await expect(ecouter).toBeEnabled({ timeout: 30_000 });
    await expect(article.getByText("0:06")).toBeVisible();
    await expect(article.getByText("Single · hors projet", { exact: false })).toBeVisible();
    await expect(article.getByText("0 écoute", { exact: true })).toBeVisible();
    await verifierAccessibilite(page, "Sons");
    await ecouter.click();
    await expect(
      page.getByRole("region", { name: "Lecteur" }).getByText("Nuit blanche (démo)"),
    ).toBeVisible();
    await article.getByRole("link", { name: "Partager « Nuit blanche (démo) »" }).click();
    const fenetre = page.getByRole("dialog", { name: "Créer un partage" });
    await expect(fenetre.getByLabel("Son à partager")).toHaveValue(/^so_/);
    await expect(fenetre.getByLabel("Son à partager").locator("option:checked")).toHaveText(
      "Nuit blanche (démo)",
    );
    await fenetre.getByRole("button", { name: "Fermer" }).click();
    await page.getByRole("link", { name: "Sons", exact: true }).click();
    await page.getByRole("button", { name: "Passer en mode clair" }).click();
    await verifierAccessibilite(page, "Sons (clair)");
    await page.getByRole("button", { name: "Passer en mode sombre" }).click();

    // Écran 9 : une seconde version de même durée.
    await page.getByRole("link", { name: "Modifier « Nuit blanche (démo) »" }).click();
    await verifierAccessibilite(page, "Modifier le son, infos");
    await page.getByRole("tab", { name: /Versions/u }).click();
    await verifierAccessibilite(page, "Modifier le son, versions");
    const ajout = page.getByRole("form", { name: "Ajouter une version" });
    await ajout.getByLabel("Nom de la version").fill("Mix 2");
    await ajout.getByLabel("Fichier du mix").setInputFiles({
      name: "mix2.wav",
      mimeType: "audio/wav",
      buffer: wav(6),
    });
    await ajout.getByRole("button", { name: "Ajouter la version" }).click();
    const mix2 = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Mix 2" }) });
    await expect(mix2.getByText("Prêt")).toBeVisible({ timeout: 30_000 });

    // R5 : un mix de durée différente est refusé, et la version vide retirée.
    await ajout.getByLabel("Nom de la version").fill("Mix trop long");
    await ajout.getByLabel("Fichier du mix").setInputFiles({
      name: "long.wav",
      mimeType: "audio/wav",
      buffer: wav(9),
    });
    await ajout.getByRole("button", { name: "Ajouter la version" }).click();
    await expect(ajout.getByRole("alert")).toContainText("Version refusée.");
    await expect(page.getByRole("heading", { name: "Mix trop long" })).toHaveCount(0);
    await verifierAccessibilite(page, "Modifier le son, version refusée");
  });
});
