import { describe, expect, it } from "vitest";

import { ValeursInvalides } from "../erreurs.js";
import { creerSlug, slugDepuisNom } from "../valeurs/slug.js";

import { adressesCandidates } from "./artiste.js";

describe("adresse de page (slug)", () => {
  it("retire accents, ponctuation et espaces", () => {
    expect(slugDepuisNom("  Chloé & Nayan !", "artiste")).toBe("chloe-nayan");
  });

  it("se replie sur une adresse par défaut pour un nom sans lettre latine", () => {
    expect(slugDepuisNom("🎧", "artiste")).toBe("artiste");
  });

  it("tronque à 40 caractères sans finir par un tiret", () => {
    const slug = slugDepuisNom(`${"a".repeat(39)} b`, "artiste");
    expect(slug).toBe("a".repeat(39));
  });

  it("refuse une adresse mal formée", () => {
    expect(() => creerSlug("Pas-Bon")).toThrow(ValeursInvalides);
    expect(() => creerSlug("a")).toThrow(ValeursInvalides);
    expect(() => creerSlug("double--tiret")).toThrow(ValeursInvalides);
  });

  it("propose le nom, puis le nom suffixé par l'identifiant du compte", () => {
    expect(adressesCandidates("u_01jfq8m4w6x2t9r3k5n7p00001", "Nayan")).toEqual([
      "nayan",
      "nayan-0001",
      "nayan-k5n7p00001",
    ]);
  });
});
