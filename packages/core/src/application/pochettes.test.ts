import { beforeEach, describe, expect, it } from "vitest";

import { flux, Monde, octetsPng } from "../../test/fakes/index.js";

import { PAGE_PAR_DEFAUT } from "./pagination.js";

import type { Compte, IdProjet, Identite, Son } from "../index.js";

let monde: Monde;
let artiste: Compte;
let nayan: Identite;
let minuit: Son;
let brume: Son;
let projetId: IdProjet;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  nayan = monde.connecte(artiste);
  ({ son: minuit } = await monde.son(artiste));
  ({ son: brume } = await monde.son(artiste, { titre: "Brume" }));
  await monde.casDUsage.deposerPochetteSon.executer(nayan, minuit.id, flux(octetsPng()));
  const { projet } = await monde.casDUsage.creerProjet.executer(nayan, {
    titre: "Avant l'aube",
    type: "ep",
  });
  projetId = projet.id;
  await monde.casDUsage.deposerPochetteProjet.executer(nayan, projetId, flux(octetsPng()));
  await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, projetId, [
    { sonId: minuit.id, decision: "retenu" },
    { sonId: brume.id, decision: "candidat" },
  ]);
});

const urlDe = (cle: string) => expect.stringContaining(cle) as unknown;

describe("pochettes dans les listes (écrans 2, 5, 6 et 1)", () => {
  it("la liste des sons montre la pochette déposée, et rien pour un son sans image", async () => {
    const page = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "-creeLe" },
      PAGE_PAR_DEFAUT,
    );

    const parTitre = new Map(page.elements.map((ligne) => [ligne.son.titre, ligne.pochette]));
    expect(parTitre.get("Minuit sur la Garonne")?.url).toEqual(urlDe(`sons/${minuit.id}/pochette`));
    expect(parTitre.get("Brume")).toBeNull();
  });

  it("la liste des projets et les sons du projet portent leurs pochettes", async () => {
    const projets = await monde.casDUsage.listerProjets.executer(
      nayan,
      { tri: "-creeLe" },
      PAGE_PAR_DEFAUT,
    );
    expect(projets.elements[0]?.pochette?.url).toEqual(urlDe(`projets/${projetId}/pochette`));

    const lignes = await monde.casDUsage.listerSonsDuProjet.executer(nayan, projetId);
    expect(lignes.map((ligne) => ligne.pochette?.url ?? null)).toEqual([
      urlDe(`sons/${minuit.id}/pochette`),
      null,
    ]);
  });

  it("le proche qui ouvre un lien voit la pochette du son et celle du projet", async () => {
    const lienSon = await monde.casDUsage.creerPartage.executer(nayan, {
      cible: { type: "son", id: minuit.id },
    });
    const vueSon = await monde.casDUsage.ouvrirPartage.executer(lienSon.jeton);
    expect(vueSon.cible.type === "son" && vueSon.cible.pochette?.url).toEqual(
      urlDe(`sons/${minuit.id}/pochette`),
    );

    const lienProjet = await monde.casDUsage.creerPartage.executer(nayan, {
      cible: { type: "projet", id: projetId },
    });
    const vueProjet = await monde.casDUsage.ouvrirPartage.executer(lienProjet.jeton);
    if (vueProjet.cible.type !== "projet") throw new Error("cible inattendue");
    expect(vueProjet.cible.pochette?.url).toEqual(urlDe(`projets/${projetId}/pochette`));
    expect(vueProjet.cible.sons[0]?.pochette?.url).toEqual(urlDe(`sons/${minuit.id}/pochette`));
  });
});
