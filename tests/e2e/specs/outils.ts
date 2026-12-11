import { AxeBuilder } from "@axe-core/playwright";
import { expect } from "@playwright/test";

import type { Page } from "@playwright/test";

/** Critères vérifiés automatiquement : WCAG 2.2 niveaux A et AA (base du RGAA 4.1). */
const CRITERES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/**
 * Passe axe sur la page telle qu'elle est affichée. Une violation fait
 * échouer le parcours, avec la règle et les éléments en cause.
 */
export async function verifierAccessibilite(page: Page, ecran: string): Promise<void> {
  const resultat = await new AxeBuilder({ page }).withTags(CRITERES).analyze();
  const violations = resultat.violations.map((violation) => ({
    regle: violation.id,
    impact: violation.impact,
    elements: violation.nodes.map((noeud) => noeud.target.join(" ")),
  }));
  expect(violations, `Accessibilité de l'écran « ${ecran} »`).toEqual([]);
}

/** Une adresse unique par parcours : les comptes s'accumulent sans se gêner. */
export function adresseUnique(prefixe: string): string {
  return `${prefixe}-${Date.now().toString(36)}@example.com`;
}

export const MOT_DE_PASSE = "une phrase de passe solide";

/** Une image PNG de 1 × 1 px : de quoi exercer le recadrage et l'envoi d'une image. */
export const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/**
 * Un WAV PCM 16 bits mono de `secondes` secondes (sinusoïde à 440 Hz) : de
 * quoi exercer la vraie chaîne ffprobe, ffmpeg et forme d'onde.
 */
export function wav(secondes: number, frequence = 8000): Buffer {
  const echantillons = secondes * frequence;
  const tampon = Buffer.alloc(44 + echantillons * 2);
  tampon.write("RIFF", 0, "ascii");
  tampon.writeUInt32LE(36 + echantillons * 2, 4);
  tampon.write("WAVEfmt ", 8, "ascii");
  tampon.writeUInt32LE(16, 16);
  tampon.writeUInt16LE(1, 20);
  tampon.writeUInt16LE(1, 22);
  tampon.writeUInt32LE(frequence, 24);
  tampon.writeUInt32LE(frequence * 2, 28);
  tampon.writeUInt16LE(2, 32);
  tampon.writeUInt16LE(16, 34);
  tampon.write("data", 36, "ascii");
  tampon.writeUInt32LE(echantillons * 2, 40);
  for (let i = 0; i < echantillons; i += 1) {
    tampon.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * 440 * i) / frequence) * 12_000),
      44 + i * 2,
    );
  }
  return tampon;
}

/** Inscrit un artiste par l'écran 15 bis : il arrive connecté dans son studio. */
export async function inscrireArtiste(page: Page, prenom: string, email: string): Promise<void> {
  await page.goto("/connexion");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.getByLabel(/Nom d.artiste/u).fill(prenom);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE);
  await page.getByLabel(/conditions/u).check();
  await page
    .getByRole("form", { name: "Créer un compte" })
    .locator('button[type="submit"]')
    .click();
  await page.getByRole("link", { name: "Aller au tableau de bord" }).click();
  await page.waitForURL("**/studio");
}

/** Importe un son de 6 s, attend qu'il soit prêt, puis lui ajoute un « Mix 2 ». */
export async function sonAvecDeuxVersions(page: Page, titre: string): Promise<void> {
  await page.getByRole("link", { name: "Sons", exact: true }).click();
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
  // Prêt : le bouton d'écoute de la carte s'active (le badge ne reste qu'en traitement).
  await expect(article.getByRole("button", { name: `Écouter « ${titre} »` })).toBeEnabled({
    timeout: 30_000,
  });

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

const MAILPIT = process.env.URL_MAILPIT ?? "http://localhost:8025";

/** Le dernier lien de l'application reçu à cette adresse, lu dans Mailpit. */
export async function lienRecu(destinataire: string, chemin: string): Promise<string> {
  const motif = chemin.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // Jusqu'à 10 s : certains e-mails partent du worker (export prêt).
  for (let essai = 0; essai < 40; essai += 1) {
    const recherche = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${destinataire}"`)}`,
    );
    const { messages } = (await recherche.json()) as { messages: { ID: string }[] };
    const dernier = messages[0];
    if (dernier !== undefined) {
      const message = await fetch(`${MAILPIT}/api/v1/message/${dernier.ID}`);
      const { Text } = (await message.json()) as { Text: string };
      const lien = new RegExp(`https?://\\S+${motif}\\S+`, "u").exec(Text)?.[0];
      if (lien !== undefined) return lien;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Aucun e-mail reçu à ${destinataire}.`);
}
