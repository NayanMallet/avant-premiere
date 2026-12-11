import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import {
  AccesRefuse,
  EcoutesMaxAtteint,
  NonAuthentifie,
  PartageDejaRevoque,
  PartageEncoreValide,
  PartageExpire,
  PartageInconnu,
  PartageRevoque,
  RessourceIntrouvable,
  SonPasPret,
  ValeursInvalides,
} from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Compte, IdSon, Identite } from "../../index.js";

const PAGE = { page: 1, limit: 20 };
const JOUR_MS = 86_400_000;

let monde: Monde;
let artiste: Compte;
let identite: Identite;
let sonId: IdSon;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  identite = monde.connecte(artiste);
  sonId = (await monde.son(artiste)).son.id;
});

function creer(surcharges = {}) {
  return monde.casDUsage.creerPartage.executer(identite, {
    cible: { type: "son", id: sonId },
    ...surcharges,
  });
}

describe("créer un partage (ligne 55)", () => {
  it("crée un lien privé avec les réglages de l'écran 4 par défaut", async () => {
    const vue = await creer();

    expect(vue.statut).toBe("actif");
    expect(vue.url).toBe(`https://web.test/p/${vue.jeton}`);
    expect(vue.partage).toMatchObject({
      cible: { type: "son", id: sonId },
      ecoutesMax: 50,
      ecoutesUtilisees: 0,
      commentairesAutorises: true,
      anonymatAutorise: true,
      aveugle: true,
      nomSceneArtiste: "Nayan",
    });
    expect(vue.partage.expireLe?.getTime()).toBe(
      monde.horloge.maintenant().getTime() + 7 * JOUR_MS,
    );
  });

  it("tire un jeton de 128 bits et ne garde que son empreinte et sa copie chiffrée", async () => {
    const vue = await creer();
    expect(vue.jeton.length).toBeGreaterThanOrEqual(22);
    expect(vue.partage.empreinteJeton).toBe(monde.jetons.empreinte(vue.jeton));
    expect(vue.partage.jetonChiffre).toBe(monde.chiffreur.chiffrer(vue.jeton));
    expect(JSON.stringify([...monde.depots.partages.lignes.values()])).not.toContain(
      `"${vue.jeton}"`,
    );
  });

  it("respecte les réglages choisis : sans expiration, écoutes illimitées", async () => {
    const vue = await creer({
      expireLe: null,
      ecoutesMax: null,
      commentairesAutorises: false,
      anonymatAutorise: false,
      aveugle: false,
    });
    expect(vue.partage).toMatchObject({
      expireLe: null,
      ecoutesMax: null,
      commentairesAutorises: false,
      anonymatAutorise: false,
      aveugle: false,
    });
  });

  it("refuse une expiration déjà passée", async () => {
    await expect(creer({ expireLe: new Date("2020-01-01T00:00:00Z") })).rejects.toThrow(
      ValeursInvalides,
    );
  });

  it("R12 — refuse un son dont la version principale n'est pas prête", async () => {
    const { son } = await monde.son(artiste, {}, { statut: "en_traitement" });
    await expect(
      monde.casDUsage.creerPartage.executer(identite, { cible: { type: "son", id: son.id } }),
    ).rejects.toThrow(SonPasPret);
  });

  it("R11 — répond 404 pour le son d'un autre artiste", async () => {
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    await expect(
      monde.casDUsage.creerPartage.executer(monde.connecte(autre), {
        cible: { type: "son", id: sonId },
      }),
    ).rejects.toThrow(RessourceIntrouvable);
  });

  it("répond 404 pour un projet ou un sondage, qui n'existent pas encore", async () => {
    await expect(
      monde.casDUsage.creerPartage.executer(identite, {
        cible: { type: "projet", id: "p_00000000000000000000000000" },
      }),
    ).rejects.toThrow(RessourceIntrouvable);
    await expect(creer({ sondageId: "sd_00000000000000000000000000" })).rejects.toThrow(
      RessourceIntrouvable,
    );
  });

  it("est réservé aux artistes connectés (401, puis 403)", async () => {
    await expect(
      monde.casDUsage.creerPartage.executer(ANONYME, { cible: { type: "son", id: sonId } }),
    ).rejects.toThrow(NonAuthentifie);
    const auditeur = await monde.compte({
      role: "auditeur",
      email: "chloe@example.com" as Compte["email"],
      motDePasseHache: null,
    });
    await expect(
      monde.casDUsage.creerPartage.executer(monde.connecte(auditeur), {
        cible: { type: "son", id: sonId },
      }),
    ).rejects.toThrow(AccesRefuse);
  });
});

describe("lister mes partages (ligne 56)", () => {
  it("ne liste que les miens, avec le jeton en clair et le statut", async () => {
    const actif = await creer();
    const revoque = await creer();
    await monde.casDUsage.revoquerPartage.executer(identite, revoque.jeton);
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });

    const page = await monde.casDUsage.listerPartages.executer(identite, {}, PAGE);
    expect(page.total).toBe(2);
    expect(page.elements.map((vue) => [vue.jeton, vue.statut])).toEqual(
      expect.arrayContaining([
        [actif.jeton, "actif"],
        [revoque.jeton, "revoque"],
      ]),
    );
    const vide = await monde.casDUsage.listerPartages.executer(monde.connecte(autre), {}, PAGE);
    expect(vide.total).toBe(0);
  });

  it("filtre les partages actifs ou non", async () => {
    await creer();
    const revoque = await creer();
    await monde.casDUsage.revoquerPartage.executer(identite, revoque.jeton);

    const actifs = await monde.casDUsage.listerPartages.executer(identite, { actif: true }, PAGE);
    const inactifs = await monde.casDUsage.listerPartages.executer(
      identite,
      { actif: false },
      PAGE,
    );
    expect(actifs.elements.map((vue) => vue.statut)).toEqual(["actif"]);
    expect(inactifs.elements.map((vue) => vue.jeton)).toEqual([revoque.jeton]);
  });
});

describe("ouvrir un lien (ligne 57)", () => {
  it("montre le son, l'artiste et les versions prêtes, sans compter d'écoute", async () => {
    const { son } = await monde.son(artiste, { titre: "Brume" });
    await monde.version(son, { libelle: "Mix 2", position: 1 });
    await monde.version(son, { libelle: "Mix 3", position: 2, statut: "en_traitement" });
    const { jeton } = await monde.casDUsage.creerPartage.executer(identite, {
      cible: { type: "son", id: son.id },
    });

    const vue = await monde.casDUsage.ouvrirPartage.executer(jeton);

    if (vue.cible.type !== "son") throw new Error("cible inattendue");
    expect(vue.cible.son.titre).toBe("Brume");
    expect(vue.artiste.nomScene).toBe("Nayan");
    expect(vue.cible.dureeMs).toBe(192_000);
    expect(vue.cible.versions.map((version) => version.libelle)).toEqual(["Mix 1", "Mix 2"]);
    expect(vue.partage.ecoutesUtilisees).toBe(0);
  });

  it("écart M7f — résume le sondage joint et compte les commentaires du son", async () => {
    const { son, principale } = await monde.son(artiste, { titre: "Brume" });
    const mix2 = await monde.version(son, { libelle: "Mix 2", position: 1 });
    const sondage = await monde.casDUsage.creerSondage.executer(identite, {
      question: "Quel mix préfères-tu ?",
      options: [
        { libelle: "Mix 1", versionId: principale.id },
        { libelle: "Mix 2", versionId: mix2.id },
      ],
    });
    const { jeton, partage } = await monde.casDUsage.creerPartage.executer(identite, {
      cible: { type: "son", id: son.id },
      sondageId: sondage.id,
    });
    const { identite: lea } = await monde.invite(partage.id);
    await monde.casDUsage.commenterSon.executer(lea, son.id, {
      positionMs: 1000,
      versionId: principale.id,
      texte: "Le refrain, frissons.",
    });

    const vue = await monde.casDUsage.ouvrirPartage.executer(jeton);

    expect(vue.sondage?.sondage.question).toBe("Quel mix préfères-tu ?");
    expect(vue.sondage?.statut).toBe("ouvert");
    expect(vue.commentaires?.get(son.id)).toBe(1);
  });

  it("écart M7f — ni sondage ni compte de commentaires quand le lien ne les ouvre pas", async () => {
    const { jeton } = await creer({ commentairesAutorises: false });
    const vue = await monde.casDUsage.ouvrirPartage.executer(jeton);
    expect(vue.sondage).toBeNull();
    expect(vue.commentaires).toBeNull();
  });

  it("répond partage-inconnu pour un jeton qui ne mène nulle part", async () => {
    await expect(monde.casDUsage.ouvrirPartage.executer("inconnu")).rejects.toThrow(PartageInconnu);
  });

  it("R10 — répond 410 pour un lien expiré, révoqué ou épuisé, avec le seul nom de l'artiste", async () => {
    const expire = await creer({ expireLe: new Date(monde.horloge.maintenant().getTime() + 1000) });
    const revoque = await creer();
    const epuise = await creer({ ecoutesMax: 1 });
    await monde.casDUsage.revoquerPartage.executer(identite, revoque.jeton);
    await monde.depots.partages.consommerEcoute(epuise.partage.id);
    monde.horloge.avancer(2000);

    const promesse = monde.casDUsage.ouvrirPartage.executer(expire.jeton);
    await expect(promesse).rejects.toThrow(PartageExpire);
    await expect(promesse).rejects.toMatchObject({ nomScene: "Nayan" });
    await expect(monde.casDUsage.ouvrirPartage.executer(revoque.jeton)).rejects.toThrow(
      PartageRevoque,
    );
    await expect(monde.casDUsage.ouvrirPartage.executer(epuise.jeton)).rejects.toThrow(
      EcoutesMaxAtteint,
    );
  });
});

describe("révoquer un partage (ligne 58)", () => {
  it("révoque avec un motif, puis refuse une seconde révocation", async () => {
    const { jeton } = await creer();
    const revocation = await monde.casDUsage.revoquerPartage.executer(
      identite,
      jeton,
      "  lien transféré  ",
    );
    expect(revocation).toEqual({
      jeton,
      revoqueLe: monde.horloge.maintenant(),
      motif: "lien transféré",
    });
    await expect(monde.casDUsage.revoquerPartage.executer(identite, jeton)).rejects.toThrow(
      PartageDejaRevoque,
    );
  });

  it("répond partage-inconnu à qui n'en est pas le propriétaire", async () => {
    const { jeton } = await creer();
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    await expect(
      monde.casDUsage.revoquerPartage.executer(monde.connecte(autre), jeton),
    ).rejects.toThrow(PartageInconnu);
    await expect(monde.casDUsage.revoquerPartage.executer(ANONYME, jeton)).rejects.toThrow(
      PartageInconnu,
    );
  });
});

describe("supprimer un lien inactif (ligne 87)", () => {
  it("retire de la liste un lien révoqué, sans toucher à ses écoutes", async () => {
    const garde = await creer();
    const { jeton, partage } = await creer();
    await monde.casDUsage.revoquerPartage.executer(identite, jeton);
    const avant = monde.depots.partages.lignes.size;

    await monde.casDUsage.supprimerPartage.executer(identite, jeton);

    const page = await monde.casDUsage.listerPartages.executer(identite, {}, PAGE);
    expect(page.elements.map((vue) => vue.jeton)).toEqual([garde.jeton]);
    expect(page.total).toBe(1);
    // Suppression logique : la ligne reste, et le proche voit toujours le 410.
    expect(monde.depots.partages.lignes.size).toBe(avant);
    expect((await monde.depots.partages.trouverParId(partage.id))?.masqueLe).toEqual(
      monde.horloge.maintenant(),
    );
    await expect(monde.casDUsage.ouvrirPartage.executer(jeton)).rejects.toThrow(PartageRevoque);
  });

  it("retire aussi un lien expiré", async () => {
    const { jeton } = await creer({
      expireLe: new Date(monde.horloge.maintenant().getTime() + 1000),
    });
    monde.horloge.avancer(2000);
    await monde.casDUsage.supprimerPartage.executer(identite, jeton);
    const page = await monde.casDUsage.listerPartages.executer(identite, {}, PAGE);
    expect(page.total).toBe(0);
  });

  it("refuse un lien encore valide : il se révoque d'abord", async () => {
    const { jeton } = await creer();
    await expect(monde.casDUsage.supprimerPartage.executer(identite, jeton)).rejects.toThrow(
      PartageEncoreValide,
    );
  });

  it("répond partage-inconnu une fois supprimé, et à qui n'en est pas le propriétaire", async () => {
    const { jeton } = await creer();
    await monde.casDUsage.revoquerPartage.executer(identite, jeton);
    await expect(monde.casDUsage.supprimerPartage.executer(ANONYME, jeton)).rejects.toThrow(
      NonAuthentifie,
    );
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    await expect(
      monde.casDUsage.supprimerPartage.executer(monde.connecte(autre), jeton),
    ).rejects.toThrow(PartageInconnu);

    await monde.casDUsage.supprimerPartage.executer(identite, jeton);
    await expect(monde.casDUsage.supprimerPartage.executer(identite, jeton)).rejects.toThrow(
      PartageInconnu,
    );
    await expect(monde.casDUsage.revoquerPartage.executer(identite, jeton)).rejects.toThrow(
      PartageInconnu,
    );
  });
});

describe("demander un nouveau lien (lignes 59 et 60)", () => {
  it("R16 — enregistre la demande d'un proche dont le lien est révoqué", async () => {
    const { jeton } = await creer();
    await monde.casDUsage.revoquerPartage.executer(identite, jeton);

    const demande = await monde.casDUsage.demanderNouveauLien.executer(jeton, {
      prenom: " Hugo ",
      email: "Hugo@Example.com",
    });
    expect(demande).toMatchObject({ prenom: "Hugo", email: "hugo@example.com" });

    const page = await monde.casDUsage.listerDemandesLien.executer(identite, jeton, PAGE);
    expect(page.elements).toEqual([demande]);
  });

  it("R16 — refuse pour un lien encore valide ou inconnu", async () => {
    const { jeton } = await creer();
    await expect(
      monde.casDUsage.demanderNouveauLien.executer(jeton, { prenom: "Hugo", email: "h@e.fr" }),
    ).rejects.toThrow(PartageEncoreValide);
    await expect(
      monde.casDUsage.demanderNouveauLien.executer("inconnu", { prenom: "Hugo", email: "h@e.fr" }),
    ).rejects.toThrow(PartageInconnu);
  });

  it("ne montre les demandes qu'au propriétaire du partage", async () => {
    const { jeton } = await creer();
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    await expect(
      monde.casDUsage.listerDemandesLien.executer(monde.connecte(autre), jeton, PAGE),
    ).rejects.toThrow(PartageInconnu);
  });
});
