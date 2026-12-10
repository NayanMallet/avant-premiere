import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import {
  AccesRefuse,
  CommentairesDesactives,
  FiltreInvalide,
  PartageRevoque,
  PositionHorsDuree,
  RessourceIntrouvable,
  ValeursInvalides,
} from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Compte, IdSon, Identite, Partage, Version } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let sonId: IdSon;
let principale: Version;
let partage: Partage;
let lea: Identite;

async function partager(surcharges: Partial<Partage> = {}): Promise<Partage> {
  const vue = await monde.casDUsage.creerPartage.executer(monde.connecte(artiste), {
    cible: { type: "son", id: sonId },
  });
  const cree = await monde.depots.partages.trouverParId(vue.partage.id);
  if (cree === null) throw new Error("Partage introuvable.");
  const modifie = { ...cree, ...surcharges };
  monde.depots.partages.lignes.set(modifie.empreinteJeton, modifie);
  return modifie;
}

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  const cree = await monde.son(artiste);
  sonId = cree.son.id;
  principale = cree.principale;
  partage = await partager({ aveugle: false });
  lea = (await monde.invite(partage.id)).identite;
});

function commenter(identite: Identite, texte = "Le refrain ici, frissons.", positionMs = 74_000) {
  return monde.casDUsage.commenterSon.executer(identite, sonId, {
    positionMs,
    versionId: principale.id,
    texte,
  });
}

function lister(identite: Identite, demande = {}) {
  return monde.casDUsage.listerCommentaires.executer(identite, sonId, { limit: 20, ...demande });
}

describe("commenter un instant du son (ligne 65)", () => {
  it("enregistre le commentaire, horodaté, sous le prénom de l'invité", async () => {
    const commentaire = await commenter(lea, "  Le refrain ici, frissons.  ");

    expect(commentaire).toMatchObject({
      sonId,
      versionId: principale.id,
      partageId: partage.id,
      positionMs: 74_000,
      texte: "Le refrain ici, frissons.",
      auteur: { prenom: "Léa", anonyme: false },
    });
  });

  it("un auditeur connecté commente par le partage qu'il a écouté, sous son prénom", async () => {
    const auditeur = await monde.compte({
      email: "tom@example.com" as Compte["email"],
      prenom: "Tom" as Compte["prenom"],
      role: "auditeur",
    });
    const identite = monde.connecte(auditeur);
    await expect(commenter(identite)).rejects.toThrow(RessourceIntrouvable);
    const jetonPartage = monde.chiffreur.dechiffrer(partage.jetonChiffre);
    await monde.casDUsage.ouvrirEcoute.executer(identite, { sonId, jetonPartage });

    expect(await commenter(identite)).toMatchObject({
      partageId: partage.id,
      compteId: auditeur.id,
      auteur: { prenom: "Tom", anonyme: false },
    });
  });

  it("R15 — en anonyme, le prénom n'est jamais gardé avec le commentaire", async () => {
    const { identite } = await monde.invite(partage.id, { anonyme: true });

    expect((await commenter(identite)).auteur).toEqual({ prenom: null, anonyme: true });
  });

  it("R15 — refuse si le partage n'autorise pas les commentaires", async () => {
    const ferme = await partager({ commentairesAutorises: false });
    const { identite } = await monde.invite(ferme.id);

    await expect(commenter(identite)).rejects.toThrow(CommentairesDesactives);
  });

  it("R15 — refuse si l'artiste a fermé les commentaires du son, sauf pour lui-même", async () => {
    const son = await monde.depots.sons.trouverParId(sonId);
    if (son === null) throw new Error("Son introuvable.");
    await monde.depots.sons.enregistrer({ ...son, commentairesAutorises: false });

    await expect(commenter(lea)).rejects.toThrow(CommentairesDesactives);
    await expect(commenter(monde.connecte(artiste))).resolves.toMatchObject({ partageId: null });
  });

  it("R14 — refuse un instant hors du son", async () => {
    await expect(commenter(lea, "Après la fin", 200_000)).rejects.toThrow(PositionHorsDuree);
  });

  it("R20 — refuse un texte vide ou une version d'un autre son", async () => {
    await expect(commenter(lea, "   ")).rejects.toThrow(ValeursInvalides);
    const autre = await monde.son(artiste);
    await expect(
      monde.casDUsage.commenterSon.executer(lea, sonId, {
        positionMs: 0,
        versionId: autre.principale.id,
        texte: "Ailleurs",
      }),
    ).rejects.toThrow(ValeursInvalides);
  });

  it("R10 — un lien révoqué répond 410 ; un inconnu ne voit pas le son (404)", async () => {
    await monde.depots.partages.revoquer(partage.id, monde.horloge.maintenant(), null);

    await expect(commenter(lea)).rejects.toThrow(PartageRevoque);
    await expect(commenter(ANONYME)).rejects.toThrow(RessourceIntrouvable);
  });
});

describe("lister les commentaires (ligne 66)", () => {
  it("les trie par position, et pagine par curseur", async () => {
    await commenter(lea, "Fin", 150_000);
    await commenter(lea, "Début", 1000);
    await commenter(lea, "Milieu", 90_000);

    const premiere = await lister(lea, { limit: 2 });
    expect(premiere.elements.map((c) => c.texte)).toEqual(["Début", "Milieu"]);
    expect(premiere.suivant).not.toBeNull();

    const seconde = await lister(lea, { limit: 2, apres: premiere.suivant ?? "" });
    expect(seconde.elements.map((c) => c.texte)).toEqual(["Fin"]);
    expect(seconde.suivant).toBeNull();
  });

  it("filtre par plage de positions ; refuse une plage à l'envers et un curseur forgé", async () => {
    await commenter(lea, "Début", 1000);
    await commenter(lea, "Milieu", 90_000);

    const plage = await lister(lea, { depuisMs: 60_000, jusquAMs: 120_000 });
    expect(plage.elements.map((c) => c.texte)).toEqual(["Milieu"]);
    await expect(lister(lea, { depuisMs: 9000, jusquAMs: 1000 })).rejects.toThrow(FiltreInvalide);
    await expect(lister(lea, { apres: "pas-un-curseur" })).rejects.toThrow(FiltreInvalide);
  });

  it("R4 — à l'aveugle, rien ne sort avant d'avoir commenté, puis tout apparaît", async () => {
    const aveugle = await partager({ aveugle: true });
    const { identite: tom } = await monde.invite(aveugle.id, { prenom: null });
    const { identite: zoe } = await monde.invite(aveugle.id);
    await commenter(tom, "Avis de Tom");

    expect(await lister(zoe)).toEqual({ elements: [], visiblesApresTonAvis: true, suivant: null });
    await commenter(zoe, "Avis de Zoé", 10_000);
    const apres = await lister(zoe);
    expect(apres.visiblesApresTonAvis).toBe(false);
    expect(apres.elements.map((c) => c.texte)).toEqual(["Avis de Zoé", "Avis de Tom"]);
  });

  it("un proche ne lit que son partage et l'artiste ; l'artiste lit tout", async () => {
    const autre = await partager({ aveugle: false });
    const { identite: tom } = await monde.invite(autre.id);
    await commenter(lea, "De Léa");
    await commenter(tom, "De Tom", 2000);
    await commenter(monde.connecte(artiste), "Merci !", 3000);

    expect((await lister(lea)).elements.map((c) => c.texte)).toEqual(["Merci !", "De Léa"]);
    expect((await lister(monde.connecte(artiste))).elements).toHaveLength(3);
  });

  it("R11 — un lien coupé ne montre plus rien : 404", async () => {
    await monde.depots.partages.revoquer(partage.id, monde.horloge.maintenant(), null);

    await expect(lister(lea)).rejects.toThrow(RessourceIntrouvable);
  });
});

describe("supprimer un commentaire (ligne 67)", () => {
  it("l'auteur et l'artiste le peuvent ; un autre proche reçoit 403", async () => {
    const { identite: tom } = await monde.invite(partage.id);
    const premier = await commenter(lea);
    const second = await commenter(lea, "Un autre");

    await expect(monde.casDUsage.supprimerCommentaire.executer(tom, premier.id)).rejects.toThrow(
      AccesRefuse,
    );
    await monde.casDUsage.supprimerCommentaire.executer(lea, premier.id);
    await monde.casDUsage.supprimerCommentaire.executer(monde.connecte(artiste), second.id);
    expect((await lister(lea)).elements).toEqual([]);
  });

  it("un proche d'un autre partage ne le voit pas : 404", async () => {
    const autre = await partager();
    const { identite: tom } = await monde.invite(autre.id);
    const commentaire = await commenter(lea);

    await expect(
      monde.casDUsage.supprimerCommentaire.executer(tom, commentaire.id),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});
