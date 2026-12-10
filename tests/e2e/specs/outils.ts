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
