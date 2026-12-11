import { beforeEach, describe, expect, it } from "vitest";

import { flux, Monde, octetsPng } from "../../../test/fakes/index.js";
import {
  AccesRefuse,
  AdresseDejaPrise,
  FichierTropLourd,
  FormatImageNonSupporte,
  NonAuthentifie,
  RessourceIntrouvable,
  SonPasPret,
  ValeursInvalides,
} from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";
import { PAGE_PAR_DEFAUT } from "../pagination.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Identite } from "../identite.js";

let monde: Monde;
let artiste: Compte;
let nayan: Identite;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  nayan = monde.connecte(artiste);
});

async function autreArtiste(): Promise<Identite> {
  return monde.connecte(await monde.artiste({ email: "chloe@example.com" as never }));
}

describe("créer un son (ligne 29)", () => {
  it("crée le son et sa version principale, qui attend son audio", async () => {
    const { son, principale } = await monde.casDUsage.creerSon.executer(
      { titre: "  Minuit sur la Garonne ", visibilite: "privee", tags: ["toulouse"] },
      nayan,
    );

    expect(son).toMatchObject({
      titre: "Minuit sur la Garonne",
      artisteId: artiste.id,
      tags: ["toulouse"],
      telechargementAutorise: false,
      versionPrincipaleId: principale.id,
    });
    expect(principale).toMatchObject({ sonId: son.id, statut: "attente_audio", dureeMs: null });
    expect(monde.depots.versions.lignes.size).toBe(1);
  });

  it("convertit les dates et trie les sections", async () => {
    const { son } = await monde.casDUsage.creerSon.executer(
      {
        titre: "Brume",
        visibilite: "programmee",
        publieLe: "2027-01-15T18:00:00+01:00",
        sections: [
          { libelle: "Refrain", debutMs: 40_000 },
          { libelle: "Intro", debutMs: 0 },
        ],
      },
      nayan,
    );
    expect(son.publieLe?.toISOString()).toBe("2027-01-15T17:00:00.000Z");
    expect(son.sections.map((section) => section.libelle)).toEqual(["Intro", "Refrain"]);
  });

  it("refuse un son programmé sans date", async () => {
    await expect(
      monde.casDUsage.creerSon.executer({ titre: "Brume", visibilite: "programmee" }, nayan),
    ).rejects.toThrow(ValeursInvalides);
  });

  it("refuse une personne non connectée (401)", async () => {
    await expect(
      monde.casDUsage.creerSon.executer({ titre: "Brume", visibilite: "privee" }, ANONYME),
    ).rejects.toThrow(NonAuthentifie);
  });

  it("refuse un auditeur : seul un artiste importe (403, OWASP API5)", async () => {
    const auditeur = await monde.compte({
      email: "proche@example.com" as never,
      role: "auditeur",
      motDePasseHache: null,
    });
    await expect(
      monde.casDUsage.creerSon.executer(
        { titre: "Brume", visibilite: "privee" },
        monde.connecte(auditeur),
      ),
    ).rejects.toThrow(AccesRefuse);
  });
});

describe("lire, lister, supprimer un son (lignes 30, 31, 33)", () => {
  it("détaille le son : artiste, versions (principale en tête), statut", async () => {
    const { son } = await monde.son(artiste);
    await monde.version(son, { libelle: "Mix 2", position: 1 });

    const detail = await monde.casDUsage.lireSon.executer(nayan, son.id);

    expect(detail.artiste).toMatchObject({ slug: "nayan", nomScene: "Nayan" });
    expect(detail.versions.map((version) => version.id)[0]).toBe(son.versionPrincipaleId);
    expect(detail).toMatchObject({ statut: "pret", dureeMs: 192_000, pochette: null });
  });

  it("R11 — 404 pour le son d'un autre artiste, jamais 403", async () => {
    const { son } = await monde.son(artiste);
    const chloe = await autreArtiste();
    await expect(monde.casDUsage.lireSon.executer(chloe, son.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
    await expect(monde.casDUsage.lireSon.executer(ANONYME, son.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
  });

  it("404 pour un son inconnu", async () => {
    await expect(
      monde.casDUsage.lireSon.executer(nayan, "so_00000000000000000000000099"),
    ).rejects.toThrow(RessourceIntrouvable);
  });

  it("ne liste que mes sons, filtrés et paginés", async () => {
    await monde.son(artiste, { titre: "Brume", tags: ["nuit"] });
    await monde.son(artiste, { titre: "Pont neuf" });
    await monde.son(await monde.artiste({ email: "chloe@example.com" as never }));

    const tous = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "titre" },
      PAGE_PAR_DEFAUT,
    );
    expect(tous.total).toBe(2);
    expect(tous.elements.map((resume) => resume.son.titre)).toEqual(["Brume", "Pont neuf"]);
    expect(tous.elements[0]).toMatchObject({ statut: "pret", dureeMs: 192_000, versions: 1 });

    const recherche = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "-creeLe", recherche: "NUIT" },
      PAGE_PAR_DEFAUT,
    );
    expect(recherche.elements.map((resume) => resume.son.titre)).toEqual(["Brume"]);

    const page2 = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "creeLe" },
      { page: 2, limit: 1 },
    );
    expect(page2).toMatchObject({ total: 2, elements: [{ son: { titre: "Pont neuf" } }] });
  });

  it("joint à chaque son son aperçu : chiffres, pic, forme d'onde et projet", async () => {
    const { son, principale } = await monde.son(artiste, { titre: "Minuit" });
    const seul = await monde.son(artiste, { titre: "Single" });
    const { projet } = await monde.casDUsage.creerProjet.executer(nayan, {
      titre: "Avant l'aube",
      type: "ep",
      placesVisees: 4,
    });
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, projet.id, [
      { sonId: son.id, decision: "retenu" },
    ]);
    const ecouteId = monde.ids.generer("ecoute");
    monde.depots.ecoutes.lignes.set(ecouteId, {
      id: ecouteId,
      sonId: son.id,
      versionId: principale.id,
      partageId: "pa_00000000000000000000000000",
      compteId: null,
      inviteId: monde.ids.generer("invite"),
      positionMs: 0,
      segmentSuivant: 2,
      ouverteLe: monde.horloge.maintenant(),
    });
    monde.depots.segments.lignes.set(`${ecouteId}#1`, {
      ecouteId,
      numero: 1,
      versionId: principale.id,
      passages: [{ debutMs: 0, finMs: 192_000 }],
      positionMs: 192_000,
      recuLe: monde.horloge.maintenant(),
    });
    const commentaireId = monde.ids.generer("commentaire");
    monde.depots.commentaires.lignes.set(commentaireId, {
      id: commentaireId,
      sonId: son.id,
      versionId: principale.id,
      partageId: null,
      compteId: artiste.id,
      inviteId: null,
      auteur: { prenom: null, anonyme: false },
      positionMs: 1000,
      texte: "Beau pont",
      creeLe: monde.horloge.maintenant(),
    });

    const liste = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "titre" },
      PAGE_PAR_DEFAUT,
    );

    const [minuit, single] = liste.elements;
    expect(minuit?.apercu).toMatchObject({
      ecoutes: 1,
      commentaires: 1,
      tauxEcouteComplete: 1,
      pic: { debutMs: 0, finMs: 15_000 },
      projet: { id: projet.id, titre: "Avant l'aube", type: "ep" },
    });
    expect(single?.son.id).toBe(seul.son.id);
    expect(single?.apercu).toEqual({
      ecoutes: 0,
      commentaires: 0,
      tauxEcouteComplete: null,
      pic: null,
      formeOnde: null,
      projet: null,
    });
  });

  it("filtre par statut et par visibilité", async () => {
    await monde.son(artiste, { titre: "Brume" }, { statut: "en_traitement" });
    await monde.son(artiste, { titre: "Pont neuf", visibilite: "publique" });
    const enCours = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "-creeLe", statut: "en_traitement" },
      PAGE_PAR_DEFAUT,
    );
    expect(enCours.elements.map((resume) => resume.son.titre)).toEqual(["Brume"]);
    const publics = await monde.casDUsage.listerSons.executer(
      nayan,
      { tri: "-ecoutes", visibilite: "publique" },
      PAGE_PAR_DEFAUT,
    );
    expect(publics.elements.map((resume) => resume.son.titre)).toEqual(["Pont neuf"]);
  });

  it("exige une session pour lister", async () => {
    await expect(
      monde.casDUsage.listerSons.executer(ANONYME, { tri: "-creeLe" }, PAGE_PAR_DEFAUT),
    ).rejects.toThrow(NonAuthentifie);
  });

  it("supprime le son, ses versions et ses fichiers", async () => {
    const { son, principale } = await monde.son(artiste);
    await monde.stockage.deposerOctets(principale.cleOriginal ?? "", new Uint8Array(4), "x");

    await monde.casDUsage.supprimerSon.executer(nayan, son.id);

    expect(monde.depots.sons.lignes.size).toBe(0);
    expect(monde.depots.versions.lignes.size).toBe(0);
    expect(monde.stockage.objets.size).toBe(0);
  });

  it("ne supprime pas le son d'un autre artiste (404)", async () => {
    const { son } = await monde.son(artiste);
    await expect(
      monde.casDUsage.supprimerSon.executer(await autreArtiste(), son.id),
    ).rejects.toThrow(RessourceIntrouvable);
    expect(monde.depots.sons.lignes.size).toBe(1);
  });
});

describe("modifier un son (ligne 32)", () => {
  it("modifie les infos fournies et garde les autres", async () => {
    const { son } = await monde.son(artiste, { genre: "rap" });
    const detail = await monde.casDUsage.modifierSon.executer(nayan, son.id, {
      titre: "Minuit sur la Garonne (v2)",
      tempo: 92,
    });
    expect(detail.son).toMatchObject({
      titre: "Minuit sur la Garonne (v2)",
      tempo: 92,
      genre: "rap",
    });
  });

  it("rend public un son prêt, avec son adresse", async () => {
    const { son } = await monde.son(artiste);
    const detail = await monde.casDUsage.modifierSon.executer(nayan, son.id, {
      visibilite: "publique",
      slug: "minuit-sur-la-garonne",
    });
    expect(detail.son).toMatchObject({ visibilite: "publique", slug: "minuit-sur-la-garonne" });
  });

  it("409 son-pas-pret : un son en traitement ne devient pas public", async () => {
    const { son } = await monde.son(artiste, {}, { statut: "en_traitement" });
    await expect(
      monde.casDUsage.modifierSon.executer(nayan, son.id, { visibilite: "publique" }),
    ).rejects.toThrow(SonPasPret);
  });

  it("409 adresse-deja-prise : deux sons d'un artiste n'ont pas la même adresse", async () => {
    const premier = await monde.son(artiste, { visibilite: "publique" });
    const second = await monde.son(artiste, { visibilite: "publique" });
    await monde.casDUsage.modifierSon.executer(nayan, premier.son.id, { slug: "brume" });
    await expect(
      monde.casDUsage.modifierSon.executer(nayan, second.son.id, { slug: "brume" }),
    ).rejects.toThrow(AdresseDejaPrise);
  });

  it("change de version principale parmi les versions du son", async () => {
    const { son } = await monde.son(artiste);
    const mix2 = await monde.version(son, { libelle: "Mix 2", position: 1 });
    const detail = await monde.casDUsage.modifierSon.executer(nayan, son.id, {
      versionPrincipaleId: mix2.id,
    });
    expect(detail.son.versionPrincipaleId).toBe(mix2.id);
    expect(detail.versions[0]?.id).toBe(mix2.id);
  });

  it("refuse une version principale étrangère au son (422)", async () => {
    const { son } = await monde.son(artiste);
    await expect(
      monde.casDUsage.modifierSon.executer(nayan, son.id, {
        versionPrincipaleId: "v_00000000000000000000000099",
      }),
    ).rejects.toThrow(ValeursInvalides);
  });

  it("refuse une section après la fin du son (422)", async () => {
    const { son } = await monde.son(artiste);
    await expect(
      monde.casDUsage.modifierSon.executer(nayan, son.id, {
        sections: [{ libelle: "Outro", debutMs: 500_000 }],
      }),
    ).rejects.toThrow(ValeursInvalides);
  });
});

describe("pochette d'un son (ligne 34)", () => {
  it("range une image PNG et renvoie son URL signée", async () => {
    const { son } = await monde.son(artiste);
    const detail = await monde.casDUsage.deposerPochetteSon.executer(
      nayan,
      son.id,
      flux(octetsPng()),
    );
    expect(detail.pochette?.url).toContain(`sons/${son.id}/pochette`);
    expect(monde.stockage.objets.get(`sons/${son.id}/pochette`)?.typeMime).toBe("image/png");
    expect(monde.reception.fichiers.every((fichier) => fichier.supprime)).toBe(true);
  });

  it("415 : refuse ce qui n'est pas une image JPEG ou PNG, et nettoie", async () => {
    const { son } = await monde.son(artiste);
    await expect(
      monde.casDUsage.deposerPochetteSon.executer(
        nayan,
        son.id,
        flux(new TextEncoder().encode("<svg></svg>")),
      ),
    ).rejects.toThrow(FormatImageNonSupporte);
    expect(monde.reception.fichiers.every((fichier) => fichier.supprime)).toBe(true);
  });

  it("413 : refuse une image de plus de 5 Mo", async () => {
    const { son } = await monde.son(artiste);
    await expect(
      monde.casDUsage.deposerPochetteSon.executer(
        nayan,
        son.id,
        flux(new Uint8Array(5 * 1024 * 1024 + 1)),
      ),
    ).rejects.toThrow(FichierTropLourd);
  });
});
