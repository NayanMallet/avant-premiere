import { describe, expect, it } from "vitest";

import { etatPartage } from "./partage.js";

import type { AccesPartage } from "./partage.js";

const MAINTENANT = new Date("2026-12-11T09:00:00.000Z");
const HIER = new Date("2026-12-10T09:00:00.000Z");
const DEMAIN = new Date("2026-12-12T09:00:00.000Z");

function partage(surcharges: Partial<AccesPartage> = {}): AccesPartage {
  return {
    id: "pa_00000000000000000000000001",
    artisteId: "u_00000000000000000000000001",
    nomSceneArtiste: "Nayan",
    expireLe: null,
    revoqueLe: null,
    ecoutesMax: null,
    ecoutesUtilisees: 0,
    anonymatAutorise: true,
    ...surcharges,
  };
}

describe("état d'un partage", () => {
  it("R10 — un lien sans limite est valide", () => {
    expect(etatPartage(partage(), MAINTENANT)).toBe("valide");
  });

  it("R10 — un lien dont la date est passée a expiré", () => {
    expect(etatPartage(partage({ expireLe: HIER }), MAINTENANT)).toBe("expire");
    expect(etatPartage(partage({ expireLe: DEMAIN }), MAINTENANT)).toBe("valide");
  });

  it("R10 — un lien coupé par l'artiste est révoqué, même s'il a aussi expiré", () => {
    expect(etatPartage(partage({ revoqueLe: HIER, expireLe: HIER }), MAINTENANT)).toBe("revoque");
  });

  it("R10 — une révocation programmée plus tard ne coupe pas encore le lien", () => {
    expect(etatPartage(partage({ revoqueLe: DEMAIN }), MAINTENANT)).toBe("valide");
  });

  it("R10 — un lien qui a servi toutes ses écoutes est épuisé", () => {
    expect(etatPartage(partage({ ecoutesMax: 3, ecoutesUtilisees: 3 }), MAINTENANT)).toBe("epuise");
    expect(etatPartage(partage({ ecoutesMax: 3, ecoutesUtilisees: 2 }), MAINTENANT)).toBe("valide");
  });
});
