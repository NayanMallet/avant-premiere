import { expect, test } from "@playwright/test";

import {
  adresseUnique,
  inscrireArtiste,
  sonAvecDeuxVersions,
  verifierAccessibilite,
} from "./outils.js";

import type { Page } from "@playwright/test";

/** Écran 11, vue invitée : le nom de l'artiste mène à sa page, qui rappelle ce lien. */
async function pageArtisteVueParLInvite(proche: Page): Promise<void> {
  await proche.getByRole("link", { name: "Nayan" }).click();
  const avecToi = proche.getByRole("region", { name: "Partagé avec toi" });
  await expect(avecToi).toContainText("Minuit");
  await verifierAccessibilite(proche, "Page de l'artiste vue par un invité");
  await avecToi.getByRole("link", { name: "Écouter « Minuit »" }).click();
  await expect(proche.getByRole("heading", { level: 1, name: "Bon retour" })).toBeVisible();
}

test.describe("Écrans 4, 1, 16 et 13 : partager un son, l'écouter, y revenir, couper le lien", () => {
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
    // Dès sa première écoute, la frise tire ses barres de la vraie forme d'onde (M5k).
    const formeOnde = proche.waitForResponse((reponse) =>
      reponse.url().includes("/forme-onde.json"),
    );
    await proche.goto(url);
    await expect(proche.getByRole("heading", { level: 1, name: "Minuit" })).toBeVisible();
    await verifierAccessibilite(proche, "Écouter un son partagé");
    await proche.getByRole("button", { name: "Écouter" }).click();
    await expect(proche.getByRole("button", { name: "Pause" })).toBeVisible();
    expect((await formeOnde).ok()).toBe(true);
    await proche.getByRole("combobox", { name: "Version" }).selectOption({ label: "Mix 2" });
    await expect(proche.getByRole("button", { name: "Pause" })).toBeVisible();
    await expect(proche.getByRole("alert")).toHaveCount(0);
    await verifierAccessibilite(proche, "Écouter un son partagé, en lecture");
    await proche.getByRole("button", { name: "Pause" }).click();

    // Écran 16 : le proche revient ; il reprend où il en était, ou garde ses sons.
    await proche.reload();
    await expect(proche.getByRole("heading", { level: 1, name: "Bon retour" })).toBeVisible();
    await expect(proche.getByRole("region", { name: "Tes écoutes" })).toContainText("Minuit");
    await verifierAccessibilite(proche, "Invité qui revient");
    const garder = proche.getByRole("region", { name: "Garde tes sons" });
    await garder.getByLabel("Ton prénom").fill("Léa");
    await garder.getByLabel("Ton e-mail").fill(adresseUnique("lea"));
    await garder.getByRole("button", { name: "Garder mes sons" }).click();
    await expect(garder.getByRole("status")).toContainText("Un lien de connexion part à");
    await proche.getByRole("button", { name: "Voir le son" }).click();
    await expect(proche.getByRole("heading", { level: 1, name: "Minuit" })).toBeVisible();
    await pageArtisteVueParLInvite(proche);

    // L'écoute est comptée une fois pour le lien.
    await page.reload();
    await page.getByRole("tab", { name: /Partages/u }).click();
    await expect(page.getByText("· 1 écoute")).toBeVisible();

    // La page Partages du studio liste ce lien sous le titre du son.
    await page.getByRole("link", { name: "Fermer : Modifier le son" }).click();
    await page.getByRole("link", { name: "Partages", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Partages" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Minuit" })).toBeVisible();
    await verifierAccessibilite(page, "Partages");
    await page.getByRole("link", { name: "Minuit" }).click();
    await page.getByRole("tab", { name: /Partages/u }).click();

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

    // Ligne 87 : l'artiste retire le lien désactivé de sa liste ; le proche voit le même message.
    await page.getByRole("link", { name: "Fermer : Modifier le son" }).click();
    await page.getByRole("link", { name: "Partages", exact: true }).click();
    await page.getByRole("button", { name: "Supprimer le lien 1 : Minuit" }).click();
    await verifierAccessibilite(page, "Partages, confirmer la suppression");
    await page.getByRole("button", { name: "Confirmer la suppression" }).click();
    await expect(page.getByText(/Aucun lien pour l’instant/u)).toBeVisible();
    await proche.reload();
    await expect(
      proche.getByRole("heading", { level: 1, name: "Nayan a désactivé ce lien" }),
    ).toBeVisible();
  });
});
