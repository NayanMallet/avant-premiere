import { describe, expect, it } from "vitest";

import { ajoute, barresDuPic, estNouveau, parMois } from "@/features/sons/bibliotheque";

import type { Entree } from "@/features/sons/bibliotheque";

const MAINTENANT = new Date(2026, 11, 11, 10, 0);

describe("Écran 6 : dates et pic des cartes", () => {
  it("dit quand le son a été ajouté", () => {
    expect(ajoute(new Date(2026, 11, 11, 8, 0), MAINTENANT)).toBe("ajouté aujourd'hui");
    expect(ajoute(new Date(2026, 11, 10, 23, 0), MAINTENANT)).toBe("ajouté hier");
    expect(ajoute(new Date(2026, 11, 9, 9, 0), MAINTENANT)).toBe("ajouté il y a 2 jours");
    expect(ajoute(new Date(2026, 10, 21, 9, 0), MAINTENANT)).toBe("ajouté le 21 nov.");
    expect(estNouveau(new Date(2026, 11, 10, 11, 0), MAINTENANT)).toBe(true);
    expect(estNouveau(new Date(2026, 11, 10, 9, 0), MAINTENANT)).toBe(false);
  });

  it("place le pic sur les barres de la frise", () => {
    expect(barresDuPic(72, 192_000, { debutMs: 72_000, finMs: 87_000 })).toEqual({
      debut: 27,
      fin: 32,
    });
    expect(barresDuPic(72, 192_000, null)).toBeNull();
    expect(barresDuPic(72, null, { debutMs: 0, finMs: 15_000 })).toBeNull();
    expect(barresDuPic(10, 10_000, { debutMs: 9_900, finMs: 10_000 })).toEqual({
      debut: 9,
      fin: 9,
    });
  });

  it("ne regroupe pas par mois une liste triée par nom", () => {
    const entree = { genre: "son", id: "a", ajouteLe: MAINTENANT } as unknown as Entree;
    expect(parMois([entree], "titre")).toEqual([{ mois: "", entrees: [entree] }]);
    expect(parMois([], "titre")).toEqual([]);
    expect(parMois([entree], "-creeLe")[0]?.mois).toBe("Décembre 2026");
  });
});
