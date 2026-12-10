import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { NonAuthentifie } from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Compte, Email, Ecoute, Son, Version } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let auditeur: Compte;
let minuit: { son: Son; principale: Version };
let toulouse: { son: Son; principale: Version };

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  auditeur = await monde.compte({
    email: "lea@example.com" as Email,
    role: "auditeur",
    motDePasseHache: null,
  });
  minuit = await monde.son(artiste);
  toulouse = await monde.son(artiste, { titre: "Toulouse 3h" });
});

function ecoute(surcharges: Partial<Ecoute>): Ecoute {
  const ecoute: Ecoute = {
    id: monde.ids.generer("ecoute"),
    sonId: minuit.son.id,
    versionId: minuit.principale.id,
    partageId: "pa_00000000000000000000000000",
    compteId: auditeur.id,
    inviteId: null,
    positionMs: 0,
    segmentSuivant: 0,
    ouverteLe: monde.horloge.maintenant(),
    ...surcharges,
  };
  monde.depots.ecoutes.lignes.set(ecoute.id, ecoute);
  return ecoute;
}

describe("lire la bibliothèque (ligne 16)", () => {
  it("un son par ligne, repris là où la dernière écoute s'est arrêtée", async () => {
    const premiere = monde.horloge.maintenant();
    ecoute({ positionMs: 10_000 });
    monde.horloge.avancer(60_000);
    ecoute({ sonId: toulouse.son.id, versionId: toulouse.principale.id, positionMs: 5_000 });
    monde.horloge.avancer(60_000);
    ecoute({ positionMs: 72_000 });
    // L'écoute d'un autre compte n'apparaît pas.
    ecoute({ compteId: artiste.id, positionMs: 1 });

    const page = await monde.casDUsage.lireBibliotheque.executer(
      monde.connecte(auditeur),
      "-ajouteLe",
      { page: 1, limit: 20 },
    );

    expect(page.total).toBe(2);
    expect(page.elements.map((e) => e.titre)).toEqual(["Toulouse 3h", "Minuit sur la Garonne"]);
    expect(page.elements[1]).toMatchObject({
      artiste: { nomScene: "Nayan" },
      reprise: { versionId: minuit.principale.id, positionMs: 72_000 },
      ajouteLe: premiere,
    });

    const croissant = await monde.casDUsage.lireBibliotheque.executer(
      monde.connecte(auditeur),
      "ajouteLe",
      { page: 1, limit: 1 },
    );
    expect(croissant).toMatchObject({ total: 2, elements: [{ titre: "Minuit sur la Garonne" }] });
  });

  it("compte les écoutes d'un invité rattaché au compte", async () => {
    const { invite } = await monde.invite("pa_00000000000000000000000000", {
      compteId: auditeur.id,
    });
    ecoute({ compteId: null, inviteId: invite.id, positionMs: 3_000 });
    const page = await monde.casDUsage.lireBibliotheque.executer(
      monde.connecte(auditeur),
      "-ajouteLe",
      { page: 1, limit: 20 },
    );
    expect(page.elements[0]?.reprise.positionMs).toBe(3_000);
  });

  it("exige une session", async () => {
    await expect(
      monde.casDUsage.lireBibliotheque.executer(ANONYME, "-ajouteLe", { page: 1, limit: 20 }),
    ).rejects.toThrow(NonAuthentifie);
  });
});
