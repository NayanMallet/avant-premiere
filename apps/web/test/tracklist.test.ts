import { describe, expect, it } from "vitest";

import { avecDecision, dureeTotale, monter, suggestion } from "@/features/projets/tracklist";

import type { SonDuProjet } from "@/features/projets/types";

function son(sonId: string, decision: SonDuProjet["decision"], taux: number | null = null) {
  return { sonId, decision, titre: sonId, tauxEcouteComplete: taux } as SonDuProjet;
}

describe("Écran 2 : ranger la tracklist", () => {
  it("remonte un retenu au-dessus du retenu précédent, sans toucher aux autres", () => {
    const liste = [son("a", "retenu"), son("b", "candidat"), son("c", "retenu")];
    expect(monter(liste, "c").map((ligne) => ligne.sonId)).toEqual(["c", "b", "a"]);
    expect(monter(liste, "a").map((ligne) => ligne.sonId)).toEqual(["a", "b", "c"]);
    expect(monter(liste, "z").map((ligne) => ligne.sonId)).toEqual(["a", "b", "c"]);
  });

  it("change une décision et suggère le meilleur candidat", () => {
    const liste = [son("a", "retenu", 0.9), son("b", "candidat", 0.4), son("c", "candidat", 0.6)];
    expect(avecDecision(liste, "a", "candidat")[0]?.decision).toBe("candidat");
    expect(suggestion(liste)?.sonId).toBe("c");
    expect(suggestion([son("d", "candidat")])).toBeNull();
  });

  it("additionne les durées", () => {
    expect(dureeTotale([192_000, 168_000, 215_000, null])).toBe("9:35");
  });
});
