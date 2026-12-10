import { beforeEach, describe, expect, it } from "vitest";

import { flux, Monde, octetsPng } from "../../../test/fakes/index.js";
import {
  AccesRefuse,
  AucunSonRetenu,
  FormatImageNonSupporte,
  ProjetDejaValide,
  ProjetValide,
  RessourceIntrouvable,
  SonInconnu,
  ValeursInvalides,
} from "../../domain/erreurs.js";

import type { Compte, Identite, Son } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let nayan: Identite;
let minuit: Son;
let brume: Son;

async function nouveauProjet(identite = nayan) {
  return await monde.casDUsage.creerProjet.executer(identite, {
    titre: "  Avant l'aube ",
    type: "ep",
    placesVisees: 4,
  });
}

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  nayan = monde.connecte(artiste);
  ({ son: minuit } = await monde.son(artiste));
  ({ son: brume } = await monde.son(artiste, { titre: "Brume" }));
});

describe("ligne 43 : créer un projet", () => {
  it("crée un EP privé, sans tracklist ni pochette", async () => {
    const { projet, tracklist, pochette } = await nouveauProjet();
    expect(projet).toMatchObject({
      titre: "Avant l'aube",
      type: "ep",
      visibilite: "privee",
      placesVisees: 4,
      sortiePrevueLe: null,
      valideLe: null,
    });
    expect(tracklist).toEqual([]);
    expect(pochette).toBeNull();
  });

  it("refuse un auditeur (OWASP API5)", async () => {
    const auditeur = await monde.compte({ role: "auditeur", email: "lea@example.com" as never });
    await expect(nouveauProjet(monde.connecte(auditeur))).rejects.toThrow(AccesRefuse);
  });

  it("un projet programmé a une date de sortie", async () => {
    await expect(
      monde.casDUsage.creerProjet.executer(nayan, {
        titre: "Avant l'aube",
        type: "album",
        visibilite: "programmee",
      }),
    ).rejects.toThrow(ValeursInvalides);
  });
});

describe("lignes 44 à 48 : lire, lister, modifier, supprimer", () => {
  it("liste mes projets avec leur nombre de sons, jamais ceux d'un autre", async () => {
    const { projet: cree } = await nouveauProjet();
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [
      { sonId: minuit.id, decision: "retenu" },
    ]);
    const autre = await monde.artiste({ email: "autre@example.com" as never });
    await nouveauProjet(monde.connecte(autre));
    const page = await monde.casDUsage.listerProjets.executer(
      nayan,
      { tri: "-creeLe" },
      { page: 1, limit: 20 },
    );
    expect(page.total).toBe(1);
    expect(page.elements[0]).toMatchObject({ projet: { id: cree.id }, sons: 1 });
  });

  it("le projet d'un autre est introuvable (404, OWASP API1)", async () => {
    const { projet: cree } = await nouveauProjet();
    const autre = await monde.artiste({ email: "autre@example.com" as never });
    await expect(
      monde.casDUsage.lireProjet.executer(monde.connecte(autre), cree.id),
    ).rejects.toThrow(RessourceIntrouvable);
  });

  it("modifie les infos, même quand la tracklist est validée", async () => {
    const { projet: cree } = await nouveauProjet();
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [
      { sonId: minuit.id, decision: "retenu" },
    ]);
    await monde.casDUsage.validerTracklist.executer(nayan, cree.id);
    const { projet: modifie, tracklist } = await monde.casDUsage.modifierProjet.executer(
      nayan,
      cree.id,
      { titre: "À l'aube", sortiePrevueLe: "2027-03-27", visibilite: "programmee" },
    );
    expect(modifie).toMatchObject({ titre: "À l'aube", visibilite: "programmee" });
    expect(tracklist).toEqual([minuit.id]);
    await expect(
      monde.casDUsage.modifierProjet.executer(nayan, cree.id, { sortiePrevueLe: null }),
    ).rejects.toThrow(ValeursInvalides);
  });

  it("supprimer le projet laisse ses sons dans la bibliothèque", async () => {
    const { projet: cree } = await nouveauProjet();
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [
      { sonId: minuit.id, decision: "retenu" },
    ]);
    await monde.casDUsage.deposerPochetteProjet.executer(nayan, cree.id, flux(octetsPng()));
    await monde.casDUsage.supprimerProjet.executer(nayan, cree.id);
    expect(monde.depots.projets.lignes.size).toBe(0);
    expect(monde.depots.sons.lignes.has(minuit.id)).toBe(true);
    expect([...monde.stockage.objets.keys()].some((cle) => cle.startsWith("projets/"))).toBe(false);
  });

  it("dépose une pochette PNG, refuse un autre format", async () => {
    const { projet: cree } = await nouveauProjet();
    const { pochette } = await monde.casDUsage.deposerPochetteProjet.executer(
      nayan,
      cree.id,
      flux(octetsPng()),
    );
    expect(pochette?.url).toContain(`projets/${cree.id}/pochette`);
    await expect(
      monde.casDUsage.deposerPochetteProjet.executer(
        nayan,
        cree.id,
        flux(new TextEncoder().encode("<svg></svg>")),
      ),
    ).rejects.toThrow(FormatImageNonSupporte);
  });
});

describe("lignes 49 et 50 : les sons du projet et leurs décisions", () => {
  it("remplace la liste ; la tracklist suit les retenus dans l'ordre", async () => {
    const { projet: cree } = await nouveauProjet();
    const lignes = await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [
      { sonId: brume.id, decision: "candidat" },
      { sonId: minuit.id, decision: "retenu" },
    ]);
    expect(lignes.map((ligne) => [ligne.position, ligne.titre, ligne.decision])).toEqual([
      [1, "Brume", "candidat"],
      [2, "Minuit sur la Garonne", "retenu"],
    ]);
    expect(lignes[0]?.resume).toMatchObject({ ecoutes: 0, tauxEcouteComplete: null });
    const relues = await monde.casDUsage.listerSonsDuProjet.executer(nayan, cree.id);
    expect(relues).toEqual(lignes);
    const { tracklist } = await monde.casDUsage.lireProjet.executer(nayan, cree.id);
    expect(tracklist).toEqual([minuit.id]);
  });

  it("422 son-inconnu : le son d'un autre artiste n'entre pas dans le projet", async () => {
    const { projet: cree } = await nouveauProjet();
    const autre = await monde.artiste({ email: "autre@example.com" as never });
    const { son: sienne } = await monde.son(autre);
    await expect(
      monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [
        { sonId: sienne.id, decision: "retenu" },
      ]),
    ).rejects.toThrow(SonInconnu);
  });

  it("ligne 35 : un son peut être dans plusieurs projets", async () => {
    const { projet: ep } = await nouveauProjet();
    const { projet: album } = await monde.casDUsage.creerProjet.executer(nayan, {
      titre: "Démos d'hiver",
      type: "album",
    });
    for (const id of [ep.id, album.id]) {
      await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, id, [
        { sonId: minuit.id, decision: "candidat" },
      ]);
    }
    const projets = await monde.casDUsage.listerProjetsDuSon.executer(nayan, minuit.id);
    expect(projets.map((p) => [p.projet.id, p.decision]).toSorted()).toEqual(
      [
        [ep.id, "candidat"],
        [album.id, "candidat"],
      ].toSorted(),
    );
    await monde.casDUsage.supprimerSon.executer(nayan, minuit.id);
    expect(await monde.casDUsage.listerSonsDuProjet.executer(nayan, ep.id)).toEqual([]);
  });
});

describe("lignes 53 et 54 : valider et déverrouiller la tracklist (R8)", () => {
  it("valide, refuse toute modification, puis déverrouille", async () => {
    const { projet: cree } = await nouveauProjet();
    await expect(monde.casDUsage.validerTracklist.executer(nayan, cree.id)).rejects.toThrow(
      AucunSonRetenu,
    );
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [
      { sonId: minuit.id, decision: "retenu" },
      { sonId: brume.id, decision: "ecarte" },
    ]);
    const validation = await monde.casDUsage.validerTracklist.executer(nayan, cree.id);
    expect(validation).toEqual({
      projetId: cree.id,
      valideLe: monde.horloge.maintenant(),
      tracklist: [minuit.id],
    });
    await expect(monde.casDUsage.validerTracklist.executer(nayan, cree.id)).rejects.toThrow(
      ProjetDejaValide,
    );
    await expect(
      monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, []),
    ).rejects.toThrow(ProjetValide);

    await monde.casDUsage.deverrouillerTracklist.executer(nayan, cree.id);
    await monde.casDUsage.deverrouillerTracklist.executer(nayan, cree.id);
    expect(await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, cree.id, [])).toEqual([]);
  });
});
