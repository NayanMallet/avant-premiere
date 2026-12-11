import { expect, test } from "@playwright/test";

import {
  adresseUnique,
  inscrireArtiste,
  sonAvecDeuxVersions,
  verifierAccessibilite,
} from "./outils.js";

import type { Browser, Page } from "@playwright/test";

/** Un proche sans compte, dans son propre navigateur (son cookie d'invité à lui). */
async function proche(browser: Browser, url: string): Promise<Page> {
  const page = await (await browser.newContext({ locale: "fr-FR" })).newPage();
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1, name: "Nocturne" })).toBeVisible();
  return page;
}

test.describe("Écrans 14 et 1 : sondage, commentaires horodatés, avis à l'aveugle", () => {
  test("deux proches commentent et votent ; l'artiste lit les résultats puis clôt", async ({
    page,
    browser,
  }) => {
    test.setTimeout(150_000);
    await inscrireArtiste(page, "Nayan", adresseUnique("avis"));
    await sonAvecDeuxVersions(page, "Nocturne");

    // Écran 14 : un sondage entre les deux versions.
    await page.getByRole("link", { name: "Fermer : Modifier le son" }).click();
    await page.getByRole("link", { name: "Sondages", exact: true }).click();
    await expect(page.getByText(/Aucun sondage pour l’instant/u)).toBeVisible();
    await verifierAccessibilite(page, "Sondages, vide");
    await page.getByRole("button", { name: "Nouveau sondage" }).click();
    const fenetre = page.getByRole("dialog", { name: "Nouveau sondage" });
    await fenetre.getByLabel(/Question/u).fill("Quel mix préfères-tu ?");
    for (const [lettre, version] of [
      ["A", "Version principale"],
      ["B", "Mix 2"],
    ] as const) {
      const option = fenetre.getByRole("group", { name: `Option ${lettre}` });
      await option.getByLabel("Son").selectOption({ label: "Nocturne" });
      const choix = option.getByRole("combobox", { name: "Version" });
      await expect(choix.locator("option")).toHaveCount(3);
      await choix.selectOption({ label: version });
    }
    await verifierAccessibilite(page, "Nouveau sondage");
    await fenetre.getByRole("button", { name: "Créer le sondage" }).click();
    await expect(page.getByRole("heading", { name: "Quel mix préfères-tu ?" })).toBeVisible();

    // Écran 4 : le lien emporte le sondage.
    await page.getByRole("link", { name: "Sons", exact: true }).click();
    await page.getByRole("link", { name: "Modifier « Nocturne »" }).click();
    await page.getByRole("tab", { name: /Partages/u }).click();
    await page.getByLabel("Sondage joint").selectOption({ label: "Quel mix préfères-tu ?" });
    await page.getByRole("button", { name: "Créer le lien" }).click();
    const url = await page.getByRole("textbox", { name: "Lien de partage créé" }).inputValue();

    // Écran 1, Léa : rien des autres avant son avis, puis son commentaire horodaté.
    const lea = await proche(browser, url);
    await expect(
      lea.getByText(/apparaîtront ici dès que tu auras commenté ou voté/u),
    ).toBeVisible();
    await expect(lea.getByRole("heading", { name: "Quel mix préfères-tu ?" })).toBeVisible();
    await verifierAccessibilite(lea, "Écoute, avant l'avis");
    await lea.getByRole("radio", { name: "Sous ton prénom" }).check();
    await lea.getByRole("textbox", { name: "Ton prénom" }).fill("Léa");
    await lea.getByRole("textbox", { name: /Commentaire à/u }).fill("La basse est superbe.");
    await lea.getByRole("button", { name: "Publier le commentaire" }).click();
    const commentairesLea = lea.getByRole("list", { name: "Commentaires horodatés" });
    await expect(commentairesLea.getByText("La basse est superbe.")).toBeVisible();
    await expect(commentairesLea.getByText("Léa")).toBeVisible();
    await lea.getByRole("button", { name: "Voter pour Mix 2" }).click();
    await expect(lea.getByText("100 %")).toBeVisible();
    await verifierAccessibilite(lea, "Écoute, après l'avis");

    // Écran 1, Tom : aveugle jusqu'à son vote, puis il voit le commentaire de Léa.
    const tom = await proche(browser, url);
    await expect(
      tom.getByText(/apparaîtront ici dès que tu auras commenté ou voté/u),
    ).toBeVisible();
    await expect(tom.getByText("La basse est superbe.")).toHaveCount(0);
    await tom.getByRole("button", { name: "Voter pour Version principale" }).click();
    await expect(tom.getByText("La basse est superbe.")).toBeVisible();
    await expect(tom.getByText("50 %")).toHaveCount(2);
    await tom.getByRole("button", { name: "Changer mon vote" }).click();
    await tom.getByRole("button", { name: "Voter pour Mix 2" }).click();
    await expect(tom.getByText("100 %")).toBeVisible();

    // Écran 14 : deux votants, tous pour le Mix 2 ; l'artiste clôt le sondage.
    await page.getByRole("link", { name: "Fermer : Modifier le son" }).click();
    await page.getByRole("link", { name: "Sondages", exact: true }).click();
    const resultats = page.getByRole("list", { name: "Résultats de « Quel mix préfères-tu ? »" });
    await expect(resultats.getByText("· en tête")).toBeVisible();
    await expect(page.getByText(/2 votants/u)).toBeVisible();
    await verifierAccessibilite(page, "Sondages, résultats");
    await page.getByRole("button", { name: /^Clore maintenant/u }).click();
    await expect(page.getByText("Clos", { exact: true })).toBeVisible();

    // Le sondage clos ne prend plus de vote (R2).
    await tom.reload();
    await expect(tom.getByText("Sondage clos.")).toBeVisible();
    await expect(tom.getByRole("button", { name: /^Voter/u })).toHaveCount(0);
  });
});
