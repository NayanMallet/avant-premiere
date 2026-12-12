import { beforeEach, describe, expect, it } from "vitest";

import { Monde, MOT_DE_PASSE_TEST } from "../../../test/fakes/index.js";
import { DUREE_LIEN_CONNEXION_MS } from "../../domain/sessions/lien-connexion.js";
import { DUREE_SESSION_MS } from "../../domain/sessions/session.js";

import type { Email } from "../../domain/valeurs/email.js";

let monde: Monde;
beforeEach(() => {
  monde = new Monde();
});

async function ouvrirSessionEtDemanderUnLien(): Promise<void> {
  await monde.casDUsage.ouvrirSession.executer({
    email: "nayan@example.com",
    motDePasse: MOT_DE_PASSE_TEST,
  });
  await monde.casDUsage.demanderLienConnexion.executer({ email: "nayan@example.com" });
}

describe("effacer chaque nuit les jetons périmés (RGPD, durées de conservation)", () => {
  it("garde ce qui est encore valable", async () => {
    const compte = await monde.compte();
    await ouvrirSessionEtDemanderUnLien();
    await monde.depots.confirmationsEmail.ajouter({
      empreinteJeton: "confirmation",
      compteId: compte.id,
      nouvelEmail: "nouvelle@example.com" as Email,
      creeLe: monde.horloge.maintenant(),
      expireLe: new Date(monde.horloge.maintenant().getTime() + DUREE_LIEN_CONNEXION_MS),
      utiliseLe: null,
    });

    await expect(monde.casDUsage.effacerJetonsPerimes.executer()).resolves.toBe(0);
    expect(monde.depots.sessions.lignes.size).toBe(1);
    expect(monde.depots.liensConnexion.lignes.size).toBe(1);
    expect(monde.depots.confirmationsEmail.lignes.size).toBe(1);
  });

  it("efface les liens après 15 minutes, puis les sessions après 30 jours", async () => {
    const compte = await monde.compte();
    await ouvrirSessionEtDemanderUnLien();
    await monde.depots.confirmationsEmail.ajouter({
      empreinteJeton: "confirmation",
      compteId: compte.id,
      nouvelEmail: "nouvelle@example.com" as Email,
      creeLe: monde.horloge.maintenant(),
      expireLe: new Date(monde.horloge.maintenant().getTime() + DUREE_LIEN_CONNEXION_MS),
      utiliseLe: null,
    });

    monde.horloge.avancer(DUREE_LIEN_CONNEXION_MS + 1);
    await expect(monde.casDUsage.effacerJetonsPerimes.executer()).resolves.toBe(2);
    expect(monde.depots.sessions.lignes.size).toBe(1);

    monde.horloge.avancer(DUREE_SESSION_MS);
    await expect(monde.casDUsage.effacerJetonsPerimes.executer()).resolves.toBe(1);
    expect(monde.depots.sessions.lignes.size).toBe(0);
  });
});
