import { describe, expect, it } from "vitest";

import { ValeursInvalides } from "../erreurs.js";

import { modifierCompte, verifierMotDePassePourRole } from "./compte.js";

import type { Prenom } from "../valeurs/prenom.js";
import type { Compte } from "./compte.js";

describe("compte", () => {
  it("un artiste doit choisir un mot de passe", () => {
    expect(() => {
      verifierMotDePassePourRole("artiste", false);
    }).toThrow(ValeursInvalides);
    expect(() => {
      verifierMotDePassePourRole("artiste", true);
    }).not.toThrow();
  });

  it("un auditeur n'a pas de mot de passe : il se connecte par lien e-mail", () => {
    expect(() => {
      verifierMotDePassePourRole("auditeur", true);
    }).toThrow(ValeursInvalides);
    expect(() => {
      verifierMotDePassePourRole("auditeur", false);
    }).not.toThrow();
  });

  it("ne modifie que les champs fournis", () => {
    const compte = { prenom: "Léa", langue: "fr" } as Compte;
    expect(modifierCompte(compte, { langue: "en" })).toMatchObject({ prenom: "Léa", langue: "en" });
    expect(modifierCompte(compte, { prenom: "Lé" as Prenom })).toMatchObject({
      prenom: "Lé",
      langue: "fr",
    });
  });
});
