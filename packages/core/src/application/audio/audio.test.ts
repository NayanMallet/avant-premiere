import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";

import { MESSAGE_ECHEC_CONVERSION } from "./traiter-audio.js";

import type { Version } from "../../domain/versions/version.js";

let monde: Monde;
let version: Version;

const PREMIERE = { derniere: false };
const DERNIERE = { derniere: true };

beforeEach(async () => {
  monde = new Monde();
  const artiste = await monde.artiste();
  const { principale } = await monde.son(artiste, {}, { statut: "en_traitement", cleEcoute: null });
  version = principale;
  await monde.stockage.deposerOctets(principale.cleOriginal ?? "", new Uint8Array(8), "audio/wav");
});

describe("tâche traiter-audio (worker)", () => {
  it("produit la copie d'écoute M4A, passe la version à pret et demande la forme d'onde", async () => {
    await monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE);

    const apres = monde.depots.versions.lignes.get(version.id);
    expect(apres?.statut).toBe("pret");
    expect(apres?.cleEcoute).toMatch(/ecoute\.m4a$/u);
    expect(monde.stockage.objets.get(apres?.cleEcoute ?? "")?.typeMime).toBe("audio/mp4");
    expect(monde.taches.publiees).toEqual([
      { nom: "generer-forme-onde", donnees: { versionId: version.id } },
    ]);
    expect(monde.traitement.fichiersProduits.every((fichier) => fichier.supprime)).toBe(true);
  });

  it("est idempotente : une version déjà prête n'est pas retraitée", async () => {
    await monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE);
    await monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE);
    expect(monde.taches.publiees).toHaveLength(1);
  });

  it("ignore une version supprimée entre-temps", async () => {
    monde.depots.versions.lignes.delete(version.id);
    await expect(
      monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE),
    ).resolves.toBeUndefined();
  });

  it("laisse pg-boss réessayer tant que ce n'est pas la dernière tentative", async () => {
    monde.traitement.echecs = 1;
    await expect(
      monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE),
    ).rejects.toThrow("ffmpeg");
    expect(monde.depots.versions.lignes.get(version.id)?.statut).toBe("en_traitement");
  });

  it("passe la version en echec, avec un message, à la dernière tentative", async () => {
    monde.traitement.echecs = 1;
    await monde.worker.traiterAudio.executer({ versionId: version.id }, DERNIERE);
    expect(monde.depots.versions.lignes.get(version.id)).toMatchObject({
      statut: "echec",
      messageEchec: MESSAGE_ECHEC_CONVERSION,
    });
  });

  it("ne marque pas prête une version dont le fichier a changé pendant la conversion", async () => {
    const original = monde.traitement.convertirPourEcoute.bind(monde.traitement);
    monde.traitement.convertirPourEcoute = async (source) => {
      await monde.depots.versions.enregistrer({ ...version, cleOriginal: "autre" });
      return original(source);
    };
    await monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE);
    expect(monde.depots.versions.lignes.get(version.id)?.statut).toBe("en_traitement");
    expect(monde.taches.publiees).toEqual([]);
  });
});

describe("tâche generer-forme-onde (worker)", () => {
  beforeEach(async () => {
    await monde.worker.traiterAudio.executer({ versionId: version.id }, PREMIERE);
  });

  it("range la forme d'onde en JSON audiowaveform et la rattache à la version", async () => {
    await monde.worker.genererFormeOnde.executer({ versionId: version.id }, PREMIERE);

    const cle = monde.depots.versions.lignes.get(version.id)?.cleFormeOnde ?? "";
    const objet = monde.stockage.objets.get(cle);
    expect(objet?.typeMime).toBe("application/json");
    const forme = JSON.parse(new TextDecoder().decode(objet?.octets)) as { version: number };
    expect(forme.version).toBe(2);
  });

  it("ne recalcule pas une forme d'onde déjà rangée", async () => {
    await monde.worker.genererFormeOnde.executer({ versionId: version.id }, PREMIERE);
    monde.traitement.echecs = 1;
    await expect(
      monde.worker.genererFormeOnde.executer({ versionId: version.id }, PREMIERE),
    ).resolves.toBeUndefined();
  });

  it("réessaie, puis abandonne sans casser la version au dernier échec", async () => {
    monde.traitement.echecs = 2;
    await expect(
      monde.worker.genererFormeOnde.executer({ versionId: version.id }, PREMIERE),
    ).rejects.toThrow("ffmpeg");
    await monde.worker.genererFormeOnde.executer({ versionId: version.id }, DERNIERE);
    expect(monde.depots.versions.lignes.get(version.id)).toMatchObject({
      statut: "pret",
      cleFormeOnde: null,
    });
  });

  it("ignore une version qui n'est pas prête", async () => {
    monde.depots.versions.lignes.set(version.id, { ...version, statut: "echec" });
    await monde.worker.genererFormeOnde.executer({ versionId: version.id }, PREMIERE);
    expect(monde.depots.versions.lignes.get(version.id)?.cleFormeOnde).toBeNull();
  });

  it("n'écrit rien si le fichier a changé pendant le calcul", async () => {
    const original = monde.traitement.echantillonsMono.bind(monde.traitement);
    monde.traitement.echantillonsMono = async () => {
      const actuelle = monde.depots.versions.lignes.get(version.id);
      if (actuelle !== undefined) {
        monde.depots.versions.lignes.set(version.id, { ...actuelle, cleOriginal: "autre" });
      }
      return original();
    };
    await monde.worker.genererFormeOnde.executer({ versionId: version.id }, PREMIERE);
    expect(monde.depots.versions.lignes.get(version.id)?.cleFormeOnde).toBeNull();
  });
});
