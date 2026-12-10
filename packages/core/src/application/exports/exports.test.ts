import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { DELAI_SUPPRESSION_MS } from "../../domain/comptes/compte.js";
import { ExportEnCours, NonAuthentifie, RessourceIntrouvable } from "../../domain/erreurs.js";
import { clesStockageExport, DUREE_EXPORT_MS } from "../../domain/exports/export.js";
import { ANONYME } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";

let monde: Monde;
let artiste: Compte;
let identite: Identite;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  identite = monde.connecte(artiste);
});

async function demanderEtPreparer() {
  const demande = await monde.casDUsage.demanderExport.executer(identite);
  const tache = monde.taches.exports.at(-1);
  if (tache === undefined) throw new Error("Aucune tâche d'export publiée.");
  await monde.casDUsage.preparerExport.executer(tache);
  return demande;
}

describe("export des données (lignes 17 et 18, R17)", () => {
  it("demande : 202 en préparation, une tâche publiée, un seul export à la fois", async () => {
    const demande = await monde.casDUsage.demanderExport.executer(identite);
    expect(demande).toMatchObject({ statut: "en_preparation", url: null, expireLe: null });
    expect(monde.taches.exports).toEqual([{ exportId: demande.id }]);
    await expect(monde.casDUsage.demanderExport.executer(identite)).rejects.toThrow(ExportEnCours);
  });

  it("le worker dépose l'archive, la rend lisible 7 jours et prévient par e-mail", async () => {
    const demande = await demanderEtPreparer();
    expect(monde.stockage.objets.get(clesStockageExport.archive(demande.id))?.typeMime).toBe(
      "application/zip",
    );
    const lu = await monde.casDUsage.lireExport.executer(identite, demande.id);
    expect(lu.statut).toBe("pret");
    expect(lu.url).toContain(demande.id);
    expect(lu.expireLe?.getTime()).toBe(monde.horloge.maintenant().getTime() + DUREE_EXPORT_MS);
    expect(monde.messagerie.exportsPrets).toEqual([
      expect.objectContaining({
        destinataire: artiste.email,
        url: `https://web.test/reglages?export=${demande.id}`,
      }),
    ]);
    // Une fois prêt, un nouvel export peut être demandé.
    await expect(monde.casDUsage.demanderExport.executer(identite)).resolves.toBeDefined();
  });

  it("l'archive contient les données, jamais les secrets", async () => {
    const { son } = await monde.son(artiste);
    await monde.casDUsage.creerPartage.executer(identite, { cible: { type: "son", id: son.id } });
    await demanderEtPreparer();
    const noms = monde.archiveur.fichiers.map((fichier) => fichier.nom);
    expect(noms).toEqual([
      "LISEZMOI.txt",
      "compte.json",
      "profil.json",
      "preferences.json",
      "sons.json",
      "projets.json",
      "partages.json",
    ]);
    expect(monde.archiveur.json("compte.json")).toMatchObject({ email: artiste.email });
    expect(monde.archiveur.json("compte.json")).not.toHaveProperty("motDePasseHache");
    expect(monde.archiveur.json("sons.json")).toEqual([
      expect.objectContaining({ id: son.id, versions: [expect.any(Object)] }),
    ]);
    const [partage] = monde.archiveur.json("partages.json") as object[];
    expect(partage).not.toHaveProperty("empreinteJeton");
    expect(partage).not.toHaveProperty("jetonChiffre");
  });

  it("rejouer la tâche ne refait rien ; un export disparu est ignoré", async () => {
    await demanderEtPreparer();
    const [tache] = monde.taches.exports;
    if (tache === undefined) throw new Error("Aucune tâche.");
    await monde.casDUsage.preparerExport.executer(tache);
    expect(monde.messagerie.exportsPrets).toHaveLength(1);
    await expect(
      monde.casDUsage.preparerExport.executer({ exportId: "x_inconnu" }),
    ).resolves.toBeUndefined();
  });

  it("l'export d'un autre compte, ou sans session, est introuvable (404)", async () => {
    const demande = await demanderEtPreparer();
    const autre = monde.connecte(await monde.artiste({ email: "autre@example.com" as never }));
    await expect(monde.casDUsage.lireExport.executer(autre, demande.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
    await expect(monde.casDUsage.lireExport.executer(ANONYME, demande.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
    await expect(monde.casDUsage.demanderExport.executer(ANONYME)).rejects.toThrow(NonAuthentifie);
  });

  it("après 7 jours : expiré, sans URL, puis effacé par la tâche de nuit", async () => {
    const demande = await demanderEtPreparer();
    monde.horloge.avancer(DUREE_EXPORT_MS);
    const lu = await monde.casDUsage.lireExport.executer(identite, demande.id);
    expect(lu).toMatchObject({ statut: "expire", url: null });
    await expect(monde.casDUsage.effacerExportsExpires.executer()).resolves.toBe(1);
    expect(monde.stockage.objets.size).toBe(0);
    expect(monde.depots.exports.lignes.size).toBe(0);
  });

  it("l'effacement du compte emporte aussi ses archives", async () => {
    await demanderEtPreparer();
    await monde.casDUsage.demanderSuppressionCompte.executer(identite, {
      confirmation: "SUPPRIMER",
    });
    monde.horloge.avancer(DELAI_SUPPRESSION_MS);
    await monde.casDUsage.effacerComptesEchus.executer();
    expect(monde.stockage.objets.size).toBe(0);
  });
});
