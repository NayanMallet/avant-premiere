import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { DELAI_SUPPRESSION_MS } from "../../domain/comptes/compte.js";
import {
  ConfirmationInvalide,
  NonAuthentifie,
  PartageRevoque,
  RessourceIntrouvable,
  SuppressionDejaDemandee,
} from "../../domain/erreurs.js";
import { clesStockage } from "../../domain/versions/version.js";
import { ANONYME } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";

let monde: Monde;
let artiste: Compte;
let identite: Identite;
let jeton: string;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  identite = monde.connecte(artiste);
  const { son } = await monde.son(artiste);
  ({ jeton } = await monde.casDUsage.creerPartage.executer(identite, {
    cible: { type: "son", id: son.id },
  }));
});

const demander = (confirmation = "SUPPRIMER") =>
  monde.casDUsage.demanderSuppressionCompte.executer(identite, { confirmation });
const ouvrir = () => monde.casDUsage.ouvrirPartage.executer(jeton);

describe("suppression du compte (lignes 19 et 20, R17)", () => {
  it("programme l'effacement à J+30 et coupe tout de suite les liens", async () => {
    const { demandeeLe, effectiveLe } = await demander();
    expect(effectiveLe.getTime() - demandeeLe.getTime()).toBe(DELAI_SUPPRESSION_MS);
    expect(monde.depots.comptes.lignes.get(artiste.id)?.suppressionPrevueLe).toEqual(effectiveLe);
    await expect(ouvrir()).rejects.toThrow(PartageRevoque);
  });

  it("refuse sans le mot SUPPRIMER, ou une seconde fois", async () => {
    await expect(demander("supprimer")).rejects.toThrow(ConfirmationInvalide);
    await demander();
    await expect(demander()).rejects.toThrow(SuppressionDejaDemandee);
  });

  it("l'annulation rouvre les liens coupés par la demande, pas ceux coupés avant", async () => {
    const { son } = await monde.son(artiste, { titre: "Autre" });
    const ancien = await monde.casDUsage.creerPartage.executer(identite, {
      cible: { type: "son", id: son.id },
    });
    monde.horloge.avancer(1_000);
    await monde.casDUsage.revoquerPartage.executer(identite, ancien.jeton);
    monde.horloge.avancer(1_000);
    await demander();
    monde.horloge.avancer(86_400_000);

    await monde.casDUsage.annulerSuppressionCompte.executer(identite);

    expect(monde.depots.comptes.lignes.get(artiste.id)?.suppressionPrevueLe).toBeNull();
    await expect(ouvrir()).resolves.toBeDefined();
    await expect(monde.casDUsage.ouvrirPartage.executer(ancien.jeton)).rejects.toThrow(
      PartageRevoque,
    );
    await expect(monde.casDUsage.annulerSuppressionCompte.executer(identite)).rejects.toThrow(
      RessourceIntrouvable,
    );
  });

  it("efface à l'échéance le compte et ses fichiers, pas avant", async () => {
    const { principale } = await monde.son(artiste);
    await monde.stockage.deposerOctets(
      clesStockage.original(principale),
      new Uint8Array(4),
      "audio/wav",
    );
    await demander();
    monde.horloge.avancer(DELAI_SUPPRESSION_MS - 1);
    await expect(monde.casDUsage.effacerComptesEchus.executer()).resolves.toBe(0);
    monde.horloge.avancer(1);
    await expect(monde.casDUsage.effacerComptesEchus.executer()).resolves.toBe(1);
    expect(monde.depots.comptes.lignes.has(artiste.id)).toBe(false);
    expect(monde.stockage.objets.size).toBe(0);
  });

  it("exige une session", async () => {
    await expect(
      monde.casDUsage.demanderSuppressionCompte.executer(ANONYME, { confirmation: "SUPPRIMER" }),
    ).rejects.toThrow(NonAuthentifie);
    await expect(monde.casDUsage.annulerSuppressionCompte.executer(ANONYME)).rejects.toThrow(
      NonAuthentifie,
    );
  });
});
