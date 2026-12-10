import { describe, expect, it } from "vitest";

import { barresDepuisFormeOnde } from "@/features/ecoute/forme-onde";

describe("forme d'onde de la frise (écart M5k)", () => {
  it("réduit les paires min/max en barres, la plus forte à 100 %", () => {
    // Quatre points : silence, moyen, fort, moyen.
    const data = [0, 0, -32, 32, -128, 127, -64, 10];

    expect(barresDepuisFormeOnde({ data }, 4)).toEqual([12, 34, 100, 56]);
    expect(barresDepuisFormeOnde({ data }, 2)).toEqual([34, 100]);
  });

  it("garde des barres basses pour un silence et rien pour un JSON vide", () => {
    expect(barresDepuisFormeOnde({ data: [0, 0, 0, 0] }, 3)).toEqual([12, 12, 12]);
    expect(barresDepuisFormeOnde({ data: [] }, 3)).toBeNull();
  });
});
