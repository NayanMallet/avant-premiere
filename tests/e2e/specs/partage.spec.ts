import { expect, test } from "@playwright/test";

import { adresseUnique, inscrireArtiste, verifierAccessibilite, wav } from "./outils.js";

import type { Page } from "@playwright/test";

/** Importe un son de 6 s, attend qu'il soit prêt, puis lui ajoute un « Mix 2 ». */
async function sonAvecDeuxVersions(page: Page, titre: string): Promise<void> {
  await page.getByRole("link", { name: "Importer", exact: true }).click();
  await page.getByLabel("Choisir des fichiers").setInputFiles({
    name: `${titre}.wav`,
    mimeType: "audio/wav",
    buffer: wav(6),
  });
  await expect(page.getByText(/Envoyé/u)).toBeVisible();
  await page.getByRole("button", { name: "Continuer : infos des sons" }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("C’est enregistré.")).toBeVisible();
  await page.getByRole("link", { name: "Voir mes sons" }).click();
  const article = page.getByRole("article", { name: titre });
  await expect(article.getByText("Prêt")).toBeVisible({ timeout: 30_000 });

  await page.getByRole("link", { name: `Modifier « ${titre} »` }).click();
  await page.getByRole("tab", { name: /Versions/u }).click();
  const ajout = page.getByRole("form", { name: "Ajouter une version" });
  await ajout.getByLabel("Nom de la version").fill("Mix 2");
  await ajout.getByLabel("Fichier du mix").setInputFiles({
    name: "mix2.wav",
    mimeType: "audio/wav",
    buffer: wav(6, 16_000),
  });
  await ajout.getByRole("button", { name: "Ajouter la version" }).click();
  const mix2 = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Mix 2" }) });
  await expect(mix2.getByText("Prêt")).toBeVisible({ timeout: 30_000 });
}

test.describe("Écrans 4, 1 et 13 : partager un son, l'écouter, couper le lien", () => {
  test("un proche écoute par le lien, change de version, puis le lien est désactivé", async ({
    page,
    browser,
  }) => {
    // Deux conversions par le worker avant le partage.
    test.setTimeout(120_000);
    await inscrireArtiste(page, "Nayan", adresseUnique("partage"));
    await sonAvecDeuxVersions(page, "Minuit");

    // Écran 4 : un lien privé pour ce son.
    await page.getByRole("tab", { name: /Partages/u }).click();
    await expect(page.getByText("Aucun lien pour l’instant.")).toBeVisible();
    await verifierAccessibilite(page, "Partager un son");
    await page.getByRole("radio", { name: "24 h" }).check();
    await page.getByRole("button", { name: "Créer le lien" }).click();
    const champ = page.getByRole("textbox", { name: "Lien de partage créé" });
    const url = await champ.inputValue();
    expect(url).toMatch(/\/p\/[\w-]{22}$/u);
    await verifierAccessibilite(page, "Partager un son, lien créé");

    // Écran 1 : un proche, sans compte, dans un autre navigateur.
    const proche = await (await browser.newContext({ locale: "fr-FR" })).newPage();
    await proche.goto(url);
    await expect(proche.getByRole("heading", { level: 1, name: "Minuit" })).toBeVisible();
    await verifierAccessibilite(proche, "Écouter un son partagé");
    await proche.getByRole("button", { name: "Écouter" }).click();
    await expect(proche.getByRole("button", { name: "Pause" })).toBeVisible();
    await proche.getByRole("radio", { name: "Mix 2" }).check();
    await expect(proche.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(proche.getByRole("alert")).toHaveCount(0);
    await verifierAccessibilite(proche, "Écouter un son partagé, en lecture");
    await proche.getByRole("button", { name: "Pause" }).click();

    // L'écoute est comptée une fois pour le lien.
    await page.reload();
    await page.getByRole("tab", { name: /Partages/u }).click();
    await expect(page.getByText("· 1 écoute")).toBeVisible();

    // Écran 13 : le lien désactivé ne donne plus accès au son.
    await page.getByRole("button", { name: "Désactiver le lien de partage 1" }).click();
    await expect(page.getByText("Désactivé", { exact: true })).toBeVisible();
    await proche.reload();
    await expect(
      proche.getByRole("heading", { level: 1, name: "Nayan a désactivé ce lien" }),
    ).toBeVisible();
    await verifierAccessibilite(proche, "Lien désactivé");
    await proche.getByRole("button", { name: "Demander un nouveau lien" }).click();
    await proche.getByLabel("Ton prénom").fill("Léa");
    await proche.getByLabel("Ton e-mail, pour recevoir le lien").fill("lea@example.com");
    await proche.getByRole("button", { name: "Envoyer la demande" }).click();
    await expect(proche.getByRole("status")).toContainText("Demande envoyée.");
    await verifierAccessibilite(proche, "Lien désactivé, demande envoyée");
  });
});
