import { expect, test } from "@playwright/test";

import { adresseUnique, inscrireArtiste, PNG, verifierAccessibilite } from "./outils.js";

test.describe("Écran 11 : profil de l'artiste", () => {
  test("l'artiste complète sa page, qu'un visiteur sans compte voit ensuite", async ({
    page,
    browser,
  }) => {
    const email = adresseUnique("profil");
    const slug = email.split("@")[0]?.replaceAll(/[^a-z0-9]+/gu, "-") ?? "page";
    await inscrireArtiste(page, "Nayan", email);
    await page.getByRole("link", { name: "Mon profil" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Profil" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Nayan" })).toBeVisible();
    await verifierAccessibilite(page, "Profil");

    await page.getByRole("button", { name: "Modifier le profil" }).click();
    const dialogue = page.getByRole("dialog", { name: "Modifier ton profil" });
    await expect(dialogue.getByLabel(/Nom d.artiste/u)).toBeFocused();
    await verifierAccessibilite(page, "Modifier ton profil");
    const photo = page.waitForResponse((r) => r.url().endsWith("/artistes/moi/photo"));
    await dialogue.getByLabel("Choisir une photo").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: PNG,
    });
    const recadrage = page.getByRole("dialog", { name: "Recadrer ta photo" });
    await expect(recadrage.getByRole("button", { name: "Valider le cadrage" })).toBeEnabled();
    await verifierAccessibilite(page, "Recadrer ta photo");
    await recadrage.getByRole("button", { name: "Valider le cadrage" }).click();
    expect((await photo).status()).toBe(200);
    await dialogue.getByLabel("Adresse de ta page").fill(slug);
    await dialogue.getByLabel("Ville").fill("Toulouse");
    await dialogue.getByLabel("Genres").fill("rap, pop");
    await dialogue.getByLabel("Bio").fill("Voix, prods, nuits blanches.");
    await dialogue.getByRole("button", { name: "Ajouter un lien" }).click();
    await dialogue.getByLabel("Nom du lien 1").fill("Instagram");
    await dialogue.getByLabel("Adresse du lien 1").fill("https://instagram.com/nayan");
    await dialogue.getByRole("button", { name: "Enregistrer" }).click();
    await expect(dialogue).toBeHidden();
    await expect(page.getByText("Toulouse · rap, pop")).toBeVisible();

    await page.getByRole("button", { name: "Visiteur" }).click();
    await expect(page.getByText(/s’écoutent en privé/u)).toBeVisible();

    // Un autre contexte : aucun cookie de session, comme un visiteur.
    const contexte = await browser.newContext();
    const visiteur = await contexte.newPage();
    await visiteur.goto(new URL(`/a/${slug}`, page.url()).href);
    await expect(visiteur.getByRole("heading", { name: "Nayan" })).toBeVisible();
    await expect(visiteur.getByText("Voix, prods, nuits blanches.")).toBeVisible();
    await expect(visiteur.getByRole("link", { name: /Instagram/u })).toBeVisible();
    await verifierAccessibilite(visiteur, "Page publique d'artiste");
    await contexte.close();
  });
});
