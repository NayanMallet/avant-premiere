import { describe, expect, it } from "vitest";

import { ValeursInvalides } from "../erreurs.js";

import { creerEmail } from "./email.js";
import { creerMotDePasse } from "./mot-de-passe.js";
import { creerPrenom } from "./prenom.js";

describe("Email", () => {
  it("normalise l'adresse : espaces retirés, minuscules", () => {
    expect(creerEmail("  Lea@Example.COM ")).toBe("lea@example.com");
  });

  it.each(["", "lea", "lea@", "@example.com", "lea@example", "l ea@example.com"])(
    "refuse « %s »",
    (brute) => {
      expect(() => creerEmail(brute)).toThrow(ValeursInvalides);
    },
  );

  it("refuse une adresse de plus de 254 caractères", () => {
    expect(() => creerEmail(`${"a".repeat(250)}@example.com`)).toThrow(ValeursInvalides);
  });

  it("désigne le champ fautif par un pointeur JSON", () => {
    const erreur = captureErreur(() => creerEmail("lea", "/nouvelEmail"));
    expect(erreur.erreurs.map((champ) => champ.pointeur)).toEqual(["/nouvelEmail"]);
  });
});

describe("Prenom", () => {
  it("garde le prénom tel que la personne veut le montrer, sans espaces autour", () => {
    expect(creerPrenom(" Chloé ")).toBe("Chloé");
  });

  it.each(["", "   ", "x".repeat(51), "Lé\u0000a"])("refuse « %s »", (brut) => {
    expect(() => creerPrenom(brut)).toThrow(ValeursInvalides);
  });
});

describe("MotDePasse", () => {
  it("accepte 12 caractères", () => {
    expect(creerMotDePasse("douze-carac.")).toBe("douze-carac.");
  });

  it("compte les caractères, pas les unités UTF-16", () => {
    expect(() => creerMotDePasse("🎵".repeat(11))).toThrow(ValeursInvalides);
  });

  it.each([11, 129])("refuse %i caractères", (longueur) => {
    expect(() => creerMotDePasse("a".repeat(longueur))).toThrow(ValeursInvalides);
  });
});

function captureErreur(action: () => unknown): ValeursInvalides {
  try {
    action();
  } catch (erreur) {
    if (erreur instanceof ValeursInvalides) return erreur;
  }
  throw new Error("ValeursInvalides attendue");
}
