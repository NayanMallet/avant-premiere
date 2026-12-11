import { beforeEach, describe, expect, it } from "vitest";

import { flux, Monde, octetsWav } from "../../../test/fakes/index.js";
import {
  AudioDejaEcoute,
  DerniereVersion,
  DureeIncompatible,
  FichierTropLourd,
  FormatAudioNonSupporte,
  RessourceIntrouvable,
  ValeursInvalides,
  VersionPrincipale,
} from "../../domain/erreurs.js";

import { TAILLE_AUDIO_MAX_OCTETS } from "./deposer-audio.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Son } from "../../domain/sons/son.js";
import type { IdVersion } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";

let monde: Monde;
let artiste: Compte;
let nayan: Identite;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  nayan = monde.connecte(artiste);
});

async function sonEnAttente(): Promise<{ son: Son; principaleId: IdVersion }> {
  const { son, principale } = await monde.casDUsage.creerSon.executer(
    { titre: "Minuit sur la Garonne", visibilite: "privee" },
    nayan,
  );
  return { son, principaleId: principale.id };
}

describe("déposer l'audio d'une version (ligne 38)", () => {
  it("reçoit le fichier, lit sa durée, le range et confie la conversion au worker", async () => {
    const { son, principaleId } = await sonEnAttente();

    const version = await monde.casDUsage.deposerAudio.executer(
      nayan,
      principaleId,
      flux(octetsWav()),
    );

    expect(version).toMatchObject({ statut: "en_traitement", dureeMs: 192_000 });
    const cle = `sons/${son.id}/versions/${principaleId}/original`;
    expect(monde.stockage.objets.get(cle)?.typeMime).toBe("audio/wav");
    expect(monde.taches.publiees).toEqual([
      { nom: "traiter-audio", donnees: { versionId: principaleId } },
    ]);
    expect(monde.reception.fichiers.every((fichier) => fichier.supprime)).toBe(true);
  });

  it("R5 — refuse une deuxième version qui dure 3:15 quand la principale dure 3:12", async () => {
    const { son } = await monde.son(artiste);
    const mix2 = await monde.casDUsage.creerVersion.executer(nayan, son.id, "Mix 2");
    monde.analyseur.dureeMsSuivante = 195_000;

    await expect(
      monde.casDUsage.deposerAudio.executer(nayan, mix2.id, flux(octetsWav())),
    ).rejects.toThrow(DureeIncompatible);
    expect(monde.taches.publiees).toEqual([]);
    expect(monde.reception.fichiers.every((fichier) => fichier.supprime)).toBe(true);
  });

  it("R5 — accepte une deuxième version à moins d'une seconde près", async () => {
    const { son } = await monde.son(artiste);
    const mix2 = await monde.casDUsage.creerVersion.executer(nayan, son.id, "Mix 2");
    monde.analyseur.dureeMsSuivante = 192_700;

    const version = await monde.casDUsage.deposerAudio.executer(nayan, mix2.id, flux(octetsWav()));
    expect(version.dureeMs).toBe(192_700);
  });

  it("R7 — refuse de remplacer le fichier d'une version déjà écoutée, sans rien lire", async () => {
    const { principale } = await monde.son(artiste, {}, { ecouteeLe: new Date() });

    await expect(
      monde.casDUsage.deposerAudio.executer(nayan, principale.id, flux(octetsWav())),
    ).rejects.toThrow(AudioDejaEcoute);
    expect(monde.reception.fichiers).toHaveLength(0);
  });

  it("R7 — refuse aussi quand la première écoute arrive pendant l'envoi", async () => {
    const { principale } = await monde.son(artiste);
    async function* envoiPendantEcoute(): AsyncIterable<Uint8Array> {
      await monde.depots.versions.enregistrer({ ...principale, ecouteeLe: new Date() });
      yield octetsWav();
    }
    await expect(
      monde.casDUsage.deposerAudio.executer(nayan, principale.id, envoiPendantEcoute()),
    ).rejects.toThrow(AudioDejaEcoute);
  });

  it("415 : refuse un fichier dont la signature n'est pas audio", async () => {
    const { principaleId } = await sonEnAttente();
    await expect(
      monde.casDUsage.deposerAudio.executer(
        nayan,
        principaleId,
        flux(new TextEncoder().encode("#!/bin/sh echo pas du son")),
      ),
    ).rejects.toThrow(FormatAudioNonSupporte);
  });

  it("415 : refuse un fichier que ffprobe ne sait pas décoder", async () => {
    const { principaleId } = await sonEnAttente();
    monde.analyseur.illisible = true;
    await expect(
      monde.casDUsage.deposerAudio.executer(nayan, principaleId, flux(octetsWav())),
    ).rejects.toThrow(FormatAudioNonSupporte);
    expect(monde.reception.fichiers.every((fichier) => fichier.supprime)).toBe(true);
  });

  it("413 : refuse un fichier de plus de 200 Mo, pendant le flux", async () => {
    const { principaleId } = await sonEnAttente();
    async function* tropGros(): AsyncIterable<Uint8Array> {
      yield octetsWav();
      yield await Promise.resolve(new Uint8Array(TAILLE_AUDIO_MAX_OCTETS));
    }
    await expect(
      monde.casDUsage.deposerAudio.executer(nayan, principaleId, tropGros()),
    ).rejects.toThrow(FichierTropLourd);
  });

  it("404 pour la version d'un autre artiste", async () => {
    const { principaleId } = await sonEnAttente();
    const chloe = monde.connecte(await monde.artiste({ email: "chloe@example.com" as never }));
    await expect(
      monde.casDUsage.deposerAudio.executer(chloe, principaleId, flux(octetsWav())),
    ).rejects.toThrow(RessourceIntrouvable);
  });

  it("404 pour une version inconnue", async () => {
    await expect(
      monde.casDUsage.lireVersion.executer(nayan, "v_00000000000000000000000099"),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});

describe("gérer les versions (lignes 36, 37, 39 à 42)", () => {
  it("crée une version après les autres, en attente de son audio", async () => {
    const { son } = await monde.son(artiste);
    const mix2 = await monde.casDUsage.creerVersion.executer(
      nayan,
      son.id,
      " Mix 2 · voix devant ",
    );
    expect(mix2).toMatchObject({
      libelle: "Mix 2 · voix devant",
      position: 1,
      statut: "attente_audio",
    });

    const { versions } = await monde.casDUsage.listerVersions.executer(nayan, son.id);
    expect(versions.map((version) => version.libelle)).toEqual(["Mix 1", "Mix 2 · voix devant"]);
  });

  it("refuse une 21e version", async () => {
    const { son } = await monde.son(artiste);
    for (let numero = 2; numero <= 20; numero += 1) {
      await monde.casDUsage.creerVersion.executer(nayan, son.id, `Mix ${String(numero)}`);
    }
    await expect(monde.casDUsage.creerVersion.executer(nayan, son.id, "Mix 21")).rejects.toThrow(
      ValeursInvalides,
    );
  });

  it("lit une version et l'URL signée de sa forme d'onde", async () => {
    const { son } = await monde.son(artiste);
    const mix2 = await monde.version(son, { cleFormeOnde: "sons/x/forme-onde.json" });

    const detail = await monde.casDUsage.lireVersion.executer(nayan, mix2.id);

    expect(detail.principale).toBe(false);
    expect(detail.formeOnde?.url).toContain("forme-onde.json");
    expect(detail.formeOnde?.expireLe.getTime()).toBe(
      monde.horloge.maintenant().getTime() + 5 * 60 * 1000,
    );
    expect(detail.ecoute?.url).toContain(mix2.cleEcoute ?? "absente");
  });

  it("renomme une version", async () => {
    const { principale } = await monde.son(artiste);
    const detail = await monde.casDUsage.modifierVersion.executer(nayan, principale.id, "Master");
    expect(detail).toMatchObject({ principale: true, version: { libelle: "Master" } });
  });

  it("supprime une version secondaire et ses fichiers", async () => {
    const { son } = await monde.son(artiste);
    const mix2 = await monde.version(son, { libelle: "Mix 2" });
    await monde.stockage.deposerOctets(mix2.cleOriginal ?? "", new Uint8Array(1), "audio/wav");

    await monde.casDUsage.supprimerVersion.executer(nayan, mix2.id);

    expect(monde.depots.versions.lignes.has(mix2.id)).toBe(false);
    expect(monde.stockage.objets.size).toBe(0);
  });

  it("409 derniere-version, puis 409 version-principale", async () => {
    const { son, principale } = await monde.son(artiste);
    await expect(monde.casDUsage.supprimerVersion.executer(nayan, principale.id)).rejects.toThrow(
      DerniereVersion,
    );
    await monde.version(son, { libelle: "Mix 2" });
    await expect(monde.casDUsage.supprimerVersion.executer(nayan, principale.id)).rejects.toThrow(
      VersionPrincipale,
    );
  });

  it("ordonne les versions, la principale restant en tête de liste", async () => {
    const { son, principale } = await monde.son(artiste);
    const mix2 = await monde.version(son, { libelle: "Mix 2", position: 1 });
    const mix3 = await monde.version(son, { libelle: "Mix 3", position: 2 });

    const { versions } = await monde.casDUsage.ordonnerVersions.executer(nayan, son.id, [
      mix3.id,
      mix2.id,
      principale.id,
    ]);

    expect(versions.map((version) => version.libelle)).toEqual(["Mix 1", "Mix 3", "Mix 2"]);
  });
});

describe("lire une version en proche (ligne 39, écart M5k)", () => {
  async function procheDe(son: Son): Promise<Identite> {
    const { jeton } = await monde.casDUsage.creerPartage.executer(nayan, {
      cible: { type: "son", id: son.id },
    });
    const { invite } = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: jeton },
      { compte: null, invite: null },
    );
    return { compte: null, invite: { id: invite.id } };
  }

  it("donne au proche la forme d'onde d'une version prête du son partagé", async () => {
    const { son, principale } = await monde.son(artiste, {}, { cleFormeOnde: "formes/v.json" });
    const proche = await procheDe(son);

    const vue = await monde.casDUsage.lireVersion.executer(proche, principale.id);

    expect(vue.principale).toBe(true);
    expect(vue.formeOnde?.url).toContain("formes/v.json");
    // Le proche écoute par une écoute comptée (R10), jamais par le fichier direct.
    expect(vue.ecoute).toBeNull();
  });

  it("404 pour une version en traitement, ou pour le son d'un autre lien", async () => {
    const { son } = await monde.son(artiste);
    const enCours = await monde.version(son, {
      libelle: "Mix 2",
      position: 1,
      statut: "en_traitement",
    });
    const proche = await procheDe(son);
    const { principale: autre } = await monde.son(artiste, { titre: "Brume" });

    await expect(monde.casDUsage.lireVersion.executer(proche, enCours.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
    await expect(monde.casDUsage.lireVersion.executer(proche, autre.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
  });
});
