import { ExportEnCours, marquerPret } from "@avant-premiere/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { depotsDrizzle } from "../../src/depots/unite-de-travail.js";
import { IdentifiantsTypeId } from "../../src/services/identifiants.js";

import { demarrerBase } from "./base-de-test.js";

import type { BaseDeTest } from "./base-de-test.js";
import type { Depots, Email, Export, IdCompte, Prenom } from "@avant-premiere/core";

const ids = new IdentifiantsTypeId();
const MAINTENANT = new Date("2026-12-11T09:00:00.000Z");
const HUIT_JOURS_MS = 8 * 24 * 60 * 60 * 1000;

let base: BaseDeTest;
let depots: Depots;

beforeAll(async () => {
  base = await demarrerBase();
  depots = depotsDrizzle(base.connexion.base);
});
afterAll(async () => {
  await base.arreter();
});
beforeEach(async () => {
  await base.vider();
});

async function nouveauCompte(): Promise<IdCompte> {
  const id = ids.generer("compte");
  await depots.comptes.ajouter({
    id,
    email: `${id}@example.com` as Email,
    prenom: "Nayan" as Prenom,
    role: "artiste",
    langue: "fr",
    motDePasseHache: "$argon2id$factice",
    creeLe: MAINTENANT,
    suppressionPrevueLe: null,
  });
  return id;
}

function nouvelExport(compteId: IdCompte): Export {
  return {
    id: ids.generer("export"),
    compteId,
    demandeLe: MAINTENANT,
    preteLe: null,
    expireLe: null,
  };
}

describe("dépôt des exports (lignes 17 et 18)", () => {
  it("un seul export en préparation par compte, garanti par la base", async () => {
    const compteId = await nouveauCompte();
    const premier = nouvelExport(compteId);
    await depots.exports.ajouter(premier);
    await expect(depots.exports.enPreparation(compteId)).resolves.toEqual(premier);
    await expect(depots.exports.ajouter(nouvelExport(compteId))).rejects.toThrow(ExportEnCours);

    await depots.exports.enregistrer(marquerPret(premier, MAINTENANT));
    await expect(depots.exports.enPreparation(compteId)).resolves.toBeNull();
    await expect(depots.exports.ajouter(nouvelExport(compteId))).resolves.toBeUndefined();
    await expect(depots.exports.listerIdsDuCompte(compteId)).resolves.toHaveLength(2);
  });

  it("liste les exports expirés, puis les supprime", async () => {
    const compteId = await nouveauCompte();
    const pret = marquerPret(nouvelExport(compteId), MAINTENANT);
    await depots.exports.ajouter(pret);
    await depots.exports.ajouter(nouvelExport(await nouveauCompte()));
    await expect(depots.exports.trouverParId(pret.id)).resolves.toEqual(pret);

    await expect(depots.exports.listerExpires(MAINTENANT)).resolves.toEqual([]);
    const plusTard = new Date(MAINTENANT.getTime() + HUIT_JOURS_MS);
    await expect(depots.exports.listerExpires(plusTard)).resolves.toEqual([pret]);

    await depots.exports.supprimer(pret.id);
    await expect(depots.exports.trouverParId(pret.id)).resolves.toBeNull();
  });
});
