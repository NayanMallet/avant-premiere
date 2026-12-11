import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { NonAuthentifie, ValeursInvalides } from "../../domain/erreurs.js";
import {
  PREFERENCES_NOTIFICATIONS_PAR_DEFAUT,
  PREFERENCES_PAR_DEFAUT,
} from "../../domain/preferences/preferences.js";
import { ANONYME } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Preferences } from "../../domain/preferences/preferences.js";
import type { Identite } from "../identite.js";

let monde: Monde;
let artiste: Compte;
let identite: Identite;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  identite = monde.connecte(artiste);
});

const REGLEES: Preferences = {
  nouveauxSons: {
    visibilite: "publique",
    commentairesAutorises: false,
    votesAutorises: false,
    telechargementAutorise: true,
    qualiteStudio: false,
    genre: "rap",
  },
  partages: { expirationJours: null, ecoutesMax: null, anonymatAutorise: false, aveugle: false },
};

describe("préférences (lignes 11 et 12)", () => {
  it("rend les valeurs par défaut tant que rien n'est réglé", async () => {
    await expect(monde.casDUsage.lirePreferences.executer(identite)).resolves.toEqual(
      PREFERENCES_PAR_DEFAUT,
    );
    expect(PREFERENCES_PAR_DEFAUT.nouveauxSons.telechargementAutorise).toBe(false);
    expect(PREFERENCES_PAR_DEFAUT.partages.aveugle).toBe(true);
  });

  it("enregistre puis relit les préférences de ce compte seulement", async () => {
    await monde.casDUsage.remplacerPreferences.executer(identite, REGLEES);
    await expect(monde.casDUsage.lirePreferences.executer(identite)).resolves.toEqual(REGLEES);

    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    await expect(monde.casDUsage.lirePreferences.executer(monde.connecte(autre))).resolves.toEqual(
      PREFERENCES_PAR_DEFAUT,
    );
  });

  it("refuse une durée ou un nombre d'écoutes hors bornes, avec le champ fautif", async () => {
    const erreur = await monde.casDUsage.remplacerPreferences
      .executer(identite, {
        ...REGLEES,
        partages: { ...REGLEES.partages, expirationJours: 0, ecoutesMax: 10_001 },
      })
      .catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ValeursInvalides);
    expect((erreur as ValeursInvalides).erreurs.map((e) => e.pointeur)).toEqual([
      "/partages/expirationJours",
      "/partages/ecoutesMax",
    ]);
  });

  it("exige une session", async () => {
    await expect(monde.casDUsage.lirePreferences.executer(ANONYME)).rejects.toThrow(NonAuthentifie);
    await expect(monde.casDUsage.remplacerPreferences.executer(ANONYME, REGLEES)).rejects.toThrow(
      NonAuthentifie,
    );
  });

  it("donne leurs valeurs par défaut aux nouveaux sons", async () => {
    await monde.casDUsage.remplacerPreferences.executer(identite, REGLEES);
    const { son } = await monde.casDUsage.creerSon.executer(
      { titre: "Nuit blanche", visibilite: "privee" },
      identite,
    );
    expect(son).toMatchObject({
      genre: "rap",
      commentairesAutorises: false,
      votesAutorises: false,
      telechargementAutorise: true,
    });

    const { son: explicite } = await monde.casDUsage.creerSon.executer(
      { titre: "Matin", visibilite: "privee", genre: "electro", commentairesAutorises: true },
      identite,
    );
    expect(explicite).toMatchObject({ genre: "electro", commentairesAutorises: true });
  });

  it("donne leurs réglages par défaut aux nouveaux liens", async () => {
    const { son } = await monde.son(artiste);
    await monde.casDUsage.remplacerPreferences.executer(identite, {
      ...REGLEES,
      partages: { expirationJours: 30, ecoutesMax: 5, anonymatAutorise: false, aveugle: false },
    });
    const vue = await monde.casDUsage.creerPartage.executer(identite, {
      cible: { type: "son", id: son.id },
    });
    expect(vue.partage).toMatchObject({
      ecoutesMax: 5,
      anonymatAutorise: false,
      aveugle: false,
      commentairesAutorises: true,
    });
    expect(vue.partage.expireLe?.getTime()).toBe(
      monde.horloge.maintenant().getTime() + 30 * 86_400_000,
    );

    await monde.casDUsage.remplacerPreferences.executer(identite, REGLEES);
    const sansFin = await monde.casDUsage.creerPartage.executer(identite, {
      cible: { type: "son", id: son.id },
    });
    expect(sansFin.partage).toMatchObject({ expireLe: null, ecoutesMax: null });
  });
});

describe("préférences de notification (lignes 13 et 14)", () => {
  it("rend les valeurs par défaut, puis celles enregistrées", async () => {
    const lire = monde.casDUsage.lirePreferencesNotifications;
    await expect(lire.executer(identite)).resolves.toEqual(PREFERENCES_NOTIFICATIONS_PAR_DEFAUT);

    const reglees = { ...PREFERENCES_NOTIFICATIONS_PAR_DEFAUT, heuresCalmes: null };
    await monde.casDUsage.remplacerPreferencesNotifications.executer(identite, reglees);
    await expect(lire.executer(identite)).resolves.toEqual(reglees);
  });

  it("refuse des heures calmes mal formées ou vides", async () => {
    const remplacer = (debut: string, fin: string) =>
      monde.casDUsage.remplacerPreferencesNotifications
        .executer(identite, {
          ...PREFERENCES_NOTIFICATIONS_PAR_DEFAUT,
          heuresCalmes: { debut, fin },
        })
        .catch((e: unknown) => (e as ValeursInvalides).erreurs.map((x) => x.pointeur));
    await expect(remplacer("24:00", "8:00")).resolves.toEqual([
      "/heuresCalmes/debut",
      "/heuresCalmes/fin",
    ]);
    await expect(remplacer("22:00", "22:00")).resolves.toEqual(["/heuresCalmes/fin"]);
  });

  it("exige une session", async () => {
    await expect(monde.casDUsage.lirePreferencesNotifications.executer(ANONYME)).rejects.toThrow(
      NonAuthentifie,
    );
  });
});
