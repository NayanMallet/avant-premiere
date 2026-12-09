/** Les règles maison du lint du contrat refusent bien ce qu'elles doivent refuser. */
import { describe, expect, it } from "vitest";

import cheminsRessources from "../spectral/fonctions/chemins-ressources.js";
import locationSur201 from "../spectral/fonctions/location-sur-201.js";
import operationPubliqueJustifiee from "../spectral/fonctions/operation-publique-justifiee.js";

describe("chemins-ressources", () => {
  it.each([
    "/sons/{id}/versions",
    "/comptes/moi/mot-de-passe",
    "/confirmations-email/{jeton}",
    "/sante/pret",
  ])("accepte %s", (chemin) => {
    expect(cheminsRessources(chemin)).toEqual([]);
  });

  it("refuse un verbe dans le chemin", () => {
    expect(cheminsRessources("/sondages/{id}/annuler")).toEqual([
      { message: expect.stringContaining("est un verbe") as string },
    ]);
  });

  it("refuse un nom au singulier qui n'est pas un singleton assumé", () => {
    expect(cheminsRessources("/son/{id}")[0]?.message).toContain("ni au pluriel");
  });

  it("refuse les majuscules et les soulignés", () => {
    expect(cheminsRessources("/Sons")[0]?.message).toContain("kebab-case");
    expect(cheminsRessources("/ordre_versions")[0]?.message).toContain("kebab-case");
  });
});

describe("operation-publique-justifiee", () => {
  it("refuse une opération publique sans justification", () => {
    expect(operationPubliqueJustifiee({ security: [] })).toHaveLength(1);
  });

  it("accepte une opération publique justifiée", () => {
    expect(operationPubliqueJustifiee({ security: [], "x-acces-public": "Inscription." })).toEqual(
      [],
    );
  });

  it("accepte une opération protégée sans justification", () => {
    expect(operationPubliqueJustifiee({ security: [{ session: [] }] })).toEqual([]);
    expect(operationPubliqueJustifiee({})).toEqual([]);
  });

  it("refuse une justification sur une opération protégée", () => {
    expect(
      operationPubliqueJustifiee({ security: [{ session: [] }], "x-acces-public": "?" }),
    ).toHaveLength(1);
  });
});

describe("location-sur-201", () => {
  it("ignore une opération sans 201", () => {
    expect(locationSur201({ responses: { "200": {} } })).toEqual([]);
    expect(locationSur201({})).toEqual([]);
  });

  it("accepte un 201 avec Location, quelle que soit la casse", () => {
    expect(locationSur201({ responses: { "201": { headers: { location: {} } } } })).toEqual([]);
  });

  it("refuse un 201 sans Location ni justification", () => {
    expect(locationSur201({ responses: { "201": {} } })).toHaveLength(1);
  });

  it("accepte un 201 sans Location justifié", () => {
    expect(locationSur201({ responses: { "201": {} }, "x-sans-location": "Cookie." })).toEqual([]);
  });

  it("refuse une justification inutile", () => {
    expect(
      locationSur201({
        responses: { "201": { headers: { Location: {} } } },
        "x-sans-location": "?",
      }),
    ).toHaveLength(1);
  });
});
