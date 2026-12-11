import {
  EmailDejaUtilise,
  PREFERENCES_NOTIFICATIONS_PAR_DEFAUT,
  PREFERENCES_PAR_DEFAUT,
} from "@avant-premiere/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { artistes, partages, sons } from "../../src/base/schema.js";
import { depotsDrizzle, UniteDeTravailDrizzle } from "../../src/depots/unite-de-travail.js";
import { IdentifiantsTypeId } from "../../src/services/identifiants.js";

import { demarrerBase } from "./base-de-test.js";

import type { BaseDeTest } from "./base-de-test.js";
import type {
  Compte,
  Depots,
  Email,
  IdCompte,
  IdPartage,
  Invite,
  Prenom,
} from "@avant-premiere/core";

const ids = new IdentifiantsTypeId();
const MAINTENANT = new Date("2026-12-11T09:00:00.000Z");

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

function compte(surcharges: Partial<Compte> = {}): Compte {
  return {
    id: ids.generer("compte"),
    email: "nayan@example.com" as Email,
    prenom: "Nayan" as Prenom,
    role: "artiste",
    langue: "fr",
    motDePasseHache: "$argon2id$factice",
    creeLe: MAINTENANT,
    suppressionPrevueLe: null,
    ...surcharges,
  };
}

/** Un partage minimal d'un son de l'artiste, inséré directement en base. */
async function partage(artisteId: IdCompte, anonymatAutorise = true): Promise<IdPartage> {
  const id = ids.generer("partage");
  const sonId = ids.generer("son");
  const base_ = base.connexion.base;
  await base_
    .insert(artistes)
    .values({ compteId: artisteId, slug: `nayan-${id}`, nomScene: "Nayan", creeLe: MAINTENANT })
    .onConflictDoNothing();
  await base_.insert(sons).values({
    id: sonId,
    artisteId,
    titre: "Minuit sur la Garonne",
    visibilite: "privee",
    commentairesAutorises: true,
    votesAutorises: true,
    telechargementAutorise: false,
    versionPrincipaleId: ids.generer("version"),
    creeLe: MAINTENANT,
  });
  await base_.insert(partages).values({
    id,
    artisteId,
    empreinteJeton: `empreinte-${id}`,
    jetonChiffre: "chiffre",
    cibleType: "son",
    sonId,
    commentairesAutorises: true,
    anonymatAutorise,
    aveugle: true,
    creeLe: MAINTENANT,
  });
  return id;
}

describe("dépôt des comptes", () => {
  it("relit un compte ajouté, par identifiant et par e-mail", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);

    await expect(depots.comptes.trouverParId(nayan.id)).resolves.toEqual(nayan);
    await expect(depots.comptes.trouverParEmail(nayan.email)).resolves.toEqual(nayan);
    await expect(depots.comptes.trouverParEmail("x@example.com" as Email)).resolves.toBeNull();
  });

  it("traduit la contrainte d'unicité de l'e-mail en erreur métier", async () => {
    await depots.comptes.ajouter(compte());
    await expect(depots.comptes.ajouter(compte())).rejects.toThrow(EmailDejaUtilise);
  });

  it("laisse passer les autres erreurs de la base", async () => {
    // La base refuse un artiste sans mot de passe (contrainte de vérification).
    await expect(depots.comptes.ajouter(compte({ motDePasseHache: null }))).rejects.not.toThrow(
      EmailDejaUtilise,
    );
  });

  it("enregistre une modification", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);
    await depots.comptes.enregistrer({ ...nayan, langue: "en" });
    await expect(depots.comptes.trouverParId(nayan.id)).resolves.toMatchObject({ langue: "en" });
  });
});

describe("dépôt des sessions", () => {
  it("ajoute, retrouve par empreinte, prolonge et supprime", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);
    const session = {
      id: ids.generer("session"),
      compteId: nayan.id,
      empreinteJeton: "empreinte",
      creeLe: MAINTENANT,
      expireLe: new Date("2027-01-10T09:00:00.000Z"),
    };

    await depots.sessions.ajouter(session);
    await expect(depots.sessions.trouverParEmpreinte("empreinte")).resolves.toEqual(session);

    const prolongee = new Date("2027-01-11T09:00:00.000Z");
    await depots.sessions.prolonger(session.id, prolongee);
    await expect(depots.sessions.trouverParEmpreinte("empreinte")).resolves.toMatchObject({
      expireLe: prolongee,
    });

    await depots.sessions.supprimer(session.id);
    await expect(depots.sessions.trouverParEmpreinte("empreinte")).resolves.toBeNull();
  });
});

describe("dépôt des liens de connexion", () => {
  it("R18 — de deux utilisations simultanées, une seule réussit", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);
    const lien = {
      empreinteJeton: "lien",
      compteId: nayan.id,
      creeLe: MAINTENANT,
      expireLe: new Date("2026-12-11T09:15:00.000Z"),
      utiliseLe: null,
    };
    await depots.liensConnexion.ajouter(lien);
    await expect(depots.liensConnexion.trouverParEmpreinte("lien")).resolves.toEqual(lien);

    const resultats = await Promise.all([
      depots.liensConnexion.marquerUtilise("lien", MAINTENANT),
      depots.liensConnexion.marquerUtilise("lien", MAINTENANT),
    ]);

    expect(resultats.sort()).toEqual([false, true]);
    await expect(depots.liensConnexion.trouverParEmpreinte("lien")).resolves.toMatchObject({
      utiliseLe: MAINTENANT,
    });
    await expect(depots.liensConnexion.trouverParEmpreinte("inconnu")).resolves.toBeNull();
  });
});

describe("dépôts des partages et des invités", () => {
  it("lit l'accès à un partage avec le nom de l'artiste", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);
    const id = await partage(nayan.id);

    const acces = await depots.partages.trouverParEmpreinte(`empreinte-${id}`);

    expect(acces).toMatchObject({
      id,
      artisteId: nayan.id,
      nomSceneArtiste: "Nayan",
      cible: { type: "son" },
      expireLe: null,
      revoqueLe: null,
      ecoutesMax: null,
      ecoutesUtilisees: 0,
      anonymatAutorise: true,
    });
    await expect(depots.partages.trouverParId(id)).resolves.toEqual(acces);
    await expect(depots.partages.trouverParEmpreinte("inconnue")).resolves.toBeNull();
  });

  it("ajoute, retrouve et modifie un invité", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);
    const invite: Invite = {
      id: ids.generer("invite"),
      empreinteJeton: "appareil",
      partageId: await partage(nayan.id),
      prenom: null,
      anonyme: null,
      compteId: null,
      creeLe: MAINTENANT,
    };

    await depots.invites.ajouter(invite);
    await expect(depots.invites.trouverParEmpreinte("appareil")).resolves.toEqual(invite);

    const modifie = { ...invite, prenom: "Chloé" as Prenom, anonyme: false };
    await depots.invites.enregistrer(modifie);
    await expect(depots.invites.trouverParId(invite.id)).resolves.toEqual(modifie);
    await expect(depots.invites.trouverParEmpreinte("inconnu")).resolves.toBeNull();
  });

  it("compte les invités récents d'un partage, pas ceux d'avant ni d'un autre lien", async () => {
    const nayan = compte();
    await depots.comptes.ajouter(nayan);
    const [premier, second] = [await partage(nayan.id), await partage(nayan.id)];
    const invite = (partageId: IdPartage, creeLe: Date, empreinteJeton: string): Invite => ({
      id: ids.generer("invite"),
      empreinteJeton,
      partageId,
      prenom: null,
      anonyme: null,
      compteId: null,
      creeLe,
    });
    const ilYADeuxHeures = new Date(MAINTENANT.getTime() - 2 * 60 * 60_000);
    await depots.invites.ajouter(invite(premier, MAINTENANT, "a"));
    await depots.invites.ajouter(invite(premier, MAINTENANT, "b"));
    await depots.invites.ajouter(invite(premier, ilYADeuxHeures, "c"));
    await depots.invites.ajouter(invite(second, MAINTENANT, "d"));

    const ilYAUneHeure = new Date(MAINTENANT.getTime() - 60 * 60_000);
    await expect(depots.invites.compterDepuis(premier, ilYAUneHeure)).resolves.toBe(2);
    await expect(depots.invites.compterDepuis(second, ilYAUneHeure)).resolves.toBe(1);
  });
});

describe("sessions et confirmations d'adresse", () => {
  it("ferme les autres sessions du compte, pas celle-ci ni celles des autres", async () => {
    const a = compte();
    const b = compte({ email: "b@example.com" as Email });
    await depots.comptes.ajouter(a);
    await depots.comptes.ajouter(b);
    const session = (compteId: IdCompte, n: string) => ({
      id: ids.generer("session"),
      compteId,
      empreinteJeton: `empreinte-${n}`,
      creeLe: MAINTENANT,
      expireLe: new Date(MAINTENANT.getTime() + 86_400_000),
    });
    const garde = session(a.id, "1");
    for (const s of [garde, session(a.id, "2"), session(b.id, "3")])
      await depots.sessions.ajouter(s);

    await depots.sessions.supprimerAutres(a.id, garde.id);

    await expect(depots.sessions.trouverParEmpreinte("empreinte-1")).resolves.not.toBeNull();
    await expect(depots.sessions.trouverParEmpreinte("empreinte-2")).resolves.toBeNull();
    await expect(depots.sessions.trouverParEmpreinte("empreinte-3")).resolves.not.toBeNull();
  });

  it("R18 — une confirmation d'adresse ne sert qu'une fois", async () => {
    const a = compte();
    await depots.comptes.ajouter(a);
    await depots.confirmationsEmail.ajouter({
      empreinteJeton: "conf",
      compteId: a.id,
      nouvelEmail: "neuve@example.com" as Email,
      creeLe: MAINTENANT,
      expireLe: new Date(MAINTENANT.getTime() + 900_000),
      utiliseLe: null,
    });
    await expect(depots.confirmationsEmail.trouverParEmpreinte("conf")).resolves.toMatchObject({
      nouvelEmail: "neuve@example.com",
    });
    await expect(depots.confirmationsEmail.trouverParEmpreinte("autre")).resolves.toBeNull();
    const [premier, second] = await Promise.all([
      depots.confirmationsEmail.marquerUtilisee("conf", MAINTENANT),
      depots.confirmationsEmail.marquerUtilisee("conf", MAINTENANT),
    ]);
    expect([premier, second].filter(Boolean)).toHaveLength(1);
  });

  it("efface les sessions, liens et confirmations périmés, pas les autres (RGPD)", async () => {
    const a = compte();
    await depots.comptes.ajouter(a);
    const hier = new Date(MAINTENANT.getTime() - 86_400_000);
    const demain = new Date(MAINTENANT.getTime() + 86_400_000);
    for (const [n, expireLe] of [
      ["vieille", hier],
      ["neuve", demain],
    ] as const) {
      await depots.sessions.ajouter({
        id: ids.generer("session"),
        compteId: a.id,
        empreinteJeton: `session-${n}`,
        creeLe: hier,
        expireLe,
      });
      const lien = { compteId: a.id, creeLe: hier, expireLe, utiliseLe: null };
      await depots.liensConnexion.ajouter({ ...lien, empreinteJeton: `lien-${n}` });
      await depots.confirmationsEmail.ajouter({
        ...lien,
        empreinteJeton: `conf-${n}`,
        nouvelEmail: "neuve@example.com" as Email,
      });
    }

    await expect(depots.sessions.supprimerExpirees(MAINTENANT)).resolves.toBe(1);
    await expect(depots.liensConnexion.supprimerExpires(MAINTENANT)).resolves.toBe(1);
    await expect(depots.confirmationsEmail.supprimerExpirees(MAINTENANT)).resolves.toBe(1);
    await expect(depots.sessions.trouverParEmpreinte("session-neuve")).resolves.not.toBeNull();
    await expect(depots.liensConnexion.trouverParEmpreinte("lien-vieille")).resolves.toBeNull();
    await expect(
      depots.confirmationsEmail.trouverParEmpreinte("conf-neuve"),
    ).resolves.not.toBeNull();
  });
});

describe("dépôt des préférences", () => {
  it("crée la ligne à la première écriture, puis remplace chaque moitié à part", async () => {
    const { id } = compte();
    await depots.comptes.ajouter(compte({ id }));
    await expect(depots.preferences.lire(id)).resolves.toBeNull();
    await expect(depots.preferences.lireNotifications(id)).resolves.toBeNull();

    await depots.preferences.enregistrerNotifications(id, PREFERENCES_NOTIFICATIONS_PAR_DEFAUT);
    await expect(depots.preferences.lire(id)).resolves.toBeNull();

    const reglees = {
      ...PREFERENCES_PAR_DEFAUT,
      partages: { ...PREFERENCES_PAR_DEFAUT.partages, ecoutesMax: null },
    };
    await depots.preferences.enregistrer(id, PREFERENCES_PAR_DEFAUT);
    await depots.preferences.enregistrer(id, reglees);
    await expect(depots.preferences.lire(id)).resolves.toEqual(reglees);

    const sansHeuresCalmes = { ...PREFERENCES_NOTIFICATIONS_PAR_DEFAUT, heuresCalmes: null };
    await depots.preferences.enregistrerNotifications(id, sansHeuresCalmes);
    await expect(depots.preferences.lireNotifications(id)).resolves.toEqual(sansHeuresCalmes);
    await expect(depots.preferences.lire(id)).resolves.toEqual(reglees);
  });
});

describe("unité de travail", () => {
  it("valide tout ce que fait le travail", async () => {
    const unite = new UniteDeTravailDrizzle(base.connexion.base);
    const nayan = compte();

    await unite.executer((transaction) => transaction.comptes.ajouter(nayan));

    await expect(depots.comptes.trouverParId(nayan.id)).resolves.toEqual(nayan);
  });

  it("annule tout si le travail échoue", async () => {
    const unite = new UniteDeTravailDrizzle(base.connexion.base);
    const nayan = compte();

    await expect(
      unite.executer(async (transaction) => {
        await transaction.comptes.ajouter(nayan);
        throw new Error("échec après l'ajout");
      }),
    ).rejects.toThrow("échec après l'ajout");

    await expect(depots.comptes.trouverParId(nayan.id)).resolves.toBeNull();
  });
});

describe("connexion", () => {
  it("sait si la base répond", async () => {
    await expect(base.connexion.joignable()).resolves.toBe(true);
  });
});
