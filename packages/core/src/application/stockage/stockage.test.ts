import { describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { NonAuthentifie } from "../../domain/erreurs.js";
import { clesStockageProjet } from "../../domain/projets/projet.js";
import { LIMITE_STOCKAGE_OCTETS } from "../../domain/stockage/stockage.js";
import { clesStockage } from "../../domain/versions/version.js";
import { ANONYME } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";

describe("lire le stockage (ligne 15)", () => {
  it("additionne originaux, versions et pochettes de l'artiste seulement", async () => {
    const monde = new Monde();
    const artiste = await monde.artiste();
    const { son, principale } = await monde.son(artiste);
    const deposer = (cle: string, octets: number) =>
      monde.stockage.deposerOctets(cle, new Uint8Array(octets), "application/octet-stream");
    await deposer(clesStockage.original(principale), 1000);
    await deposer(clesStockage.ecoute(principale), 300);
    await deposer(clesStockage.formeOnde(principale), 20);
    await deposer(clesStockage.pochette(son.id), 50);
    const { projet } = await monde.casDUsage.creerProjet.executer(monde.connecte(artiste), {
      titre: "EP",
      type: "ep",
    });
    await deposer(clesStockageProjet.pochette(projet.id), 7);

    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    const { principale: sienne } = await monde.son(autre);
    await deposer(clesStockage.original(sienne), 9999);

    await expect(monde.casDUsage.lireStockage.executer(monde.connecte(artiste))).resolves.toEqual({
      utiliseOctets: 1377,
      limiteOctets: LIMITE_STOCKAGE_OCTETS,
      detail: { originaux: 1000, versions: 320, pochettes: 57 },
    });
  });

  it("exige une session", async () => {
    await expect(new Monde().casDUsage.lireStockage.executer(ANONYME)).rejects.toThrow(
      NonAuthentifie,
    );
  });
});
