import { describe, expect, it } from "vitest";

import { cadrer, echelle, glisser, zoneSource } from "@/shared/lib/recadrage";

const PAYSAGE = { largeur: 2000, hauteur: 1000 };
const CARRE = { largeur: 320, hauteur: 320 };

describe("recadrer une image (pochettes, photo, bannière)", () => {
  it("au zoom 1, le petit côté de l'image remplit le cadre", () => {
    expect(echelle(PAYSAGE, CARRE, 1)).toBeCloseTo(0.32);
    const zone = zoneSource(CARRE, cadrer(PAYSAGE, CARRE, 1, { x: 1000, y: 500 }));
    expect(zone).toEqual({ x: 500, y: 0, largeur: 1000, hauteur: 1000 });
  });

  it("garde l'image sous tout le cadre, même tirée au bord", () => {
    const cadrage = cadrer(PAYSAGE, CARRE, 1, { x: -400, y: 9999 });
    expect(cadrage.centre).toEqual({ x: 500, y: 500 });
  });

  it("zoomer resserre la zone gardée, glisser la déplace en sens inverse du doigt", () => {
    const cadrage = cadrer(PAYSAGE, CARRE, 2, { x: 1000, y: 500 });
    expect(zoneSource(CARRE, cadrage).largeur).toBe(500);
    expect(glisser(cadrage, 64, 0).x).toBe(900);
  });

  it("borne le zoom entre 1 et 4", () => {
    expect(echelle(PAYSAGE, CARRE, 10)).toBeCloseTo(0.32 * 4);
    expect(echelle(PAYSAGE, CARRE, 0)).toBeCloseTo(0.32);
  });
});
