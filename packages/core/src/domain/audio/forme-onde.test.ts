import { describe, expect, it } from "vitest";

import { calculerFormeOnde } from "./forme-onde.js";

describe("forme d'onde (format audiowaveform v2)", () => {
  it("donne une paire min/max par point, sur 8 bits", () => {
    const echantillons = new Int16Array([0, 16_384, -16_384, 0, 32_767, -32_768, 0, 0]);
    const forme = calculerFormeOnde(echantillons, 8, 2);

    expect(forme).toMatchObject({ version: 2, channels: 1, bits: 8, sample_rate: 8 });
    expect(forme.samples_per_pixel).toBe(4);
    expect(forme.length).toBe(2);
    expect(forme.data).toEqual([-64, 64, -128, 127]);
  });

  it("garde un dernier point partiel", () => {
    const forme = calculerFormeOnde(new Int16Array(5).fill(256), 4, 1);
    expect(forme.length).toBe(2);
    expect(forme.data).toEqual([0, 1, 0, 1]);
  });

  it("donne une forme vide pour un silence de durée nulle", () => {
    expect(calculerFormeOnde(new Int16Array()).data).toEqual([]);
  });
});
