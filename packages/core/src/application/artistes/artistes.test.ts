import { beforeEach, describe, expect, it } from "vitest";

import { flux, Monde, octetsPng } from "../../../test/fakes/index.js";
import {
  AccesRefuse,
  AdresseDejaPrise,
  FormatImageNonSupporte,
  RessourceIntrouvable,
  ValeursInvalides,
} from "../../domain/erreurs.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Slug } from "../../domain/valeurs/slug.js";
import type { Identite } from "../identite.js";

let monde: Monde;
let artiste: Compte;
let identite: Identite;
let slug: Slug;

const PAGE = { page: 1, limit: 20 };
const JOUR_MS = 86_400_000;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  identite = monde.connecte(artiste);
  const profil = await monde.depots.artistes.trouverParCompte(artiste.id);
  if (profil === null) throw new Error("Profil absent");
  slug = profil.slug;
});

describe("page publique d'un artiste (lignes 23 à 25)", () => {
  it("montre le profil, sans image, et la prochaine sortie publique", async () => {
    const dans = (jours: number) =>
      new Date(monde.horloge.maintenant().getTime() + jours * JOUR_MS).toISOString().slice(0, 10);
    const creer = (titre: string, sortiePrevueLe: string, visibilite: "privee" | "publique") =>
      monde.casDUsage.creerProjet.executer(identite, {
        titre,
        type: "ep",
        sortiePrevueLe,
        visibilite,
      });
    await creer("Secret", dans(3), "privee");
    await creer("Avant l'aube", dans(30), "publique");
    await creer("Plus tard", dans(90), "publique");
    await creer("Passé", dans(-10), "publique");

    const vue = await monde.casDUsage.lireArtiste.executer(slug);
    expect(vue).toMatchObject({ photoUrl: null, banniereUrl: null });
    expect(vue.prochaineSortie).toMatchObject({ titre: "Avant l'aube", sortieLe: dans(30) });

    const aVenir = await monde.casDUsage.listerProjetsArtiste.executer(slug, true, PAGE);
    expect(aVenir.elements.map(({ projet }) => projet.titre)).toEqual([
      "Avant l'aube",
      "Plus tard",
    ]);
    const tous = await monde.casDUsage.listerProjetsArtiste.executer(slug, false, PAGE);
    expect(tous.total).toBe(3);
  });

  it("ne liste que les sons publiés et prêts, les plus récents d'abord", async () => {
    const maintenant = monde.horloge.maintenant().getTime();
    await monde.son(artiste, { titre: "Privé" });
    await monde.son(artiste, {
      titre: "Ancien",
      visibilite: "publique",
      publieLe: new Date(maintenant - JOUR_MS),
    });
    await monde.son(artiste, {
      titre: "Récent",
      visibilite: "programmee",
      publieLe: new Date(maintenant),
    });
    await monde.son(artiste, {
      titre: "Demain",
      visibilite: "programmee",
      publieLe: new Date(maintenant + JOUR_MS),
    });
    await monde.son(
      artiste,
      { titre: "En cours", visibilite: "publique" },
      { statut: "en_traitement" },
    );

    const page = await monde.casDUsage.listerSonsArtiste.executer(slug, "-publieLe", PAGE);
    expect(page.elements.map((element) => element.son.titre)).toEqual(["Récent", "Ancien"]);
    expect(page.elements[0]?.dureeMs).toBe(192_000);
    const inverse = await monde.casDUsage.listerSonsArtiste.executer(slug, "publieLe", PAGE);
    expect(inverse.elements.map((element) => element.son.titre)).toEqual(["Ancien", "Récent"]);
  });

  it("donne le fichier d'écoute de la version principale d'un son public (écart M7g)", async () => {
    await monde.son(artiste, { titre: "Public", visibilite: "publique" });
    const page = await monde.casDUsage.listerSonsArtiste.executer(slug, "-publieLe", PAGE);
    expect(page.elements[0]?.ecoute?.url).toMatch(/^https:\/\//u);
  });

  it("vue d'un invité : rappelle ce que son lien partage, sinon null (écart M7g)", async () => {
    const { son } = await monde.son(artiste, { titre: "Minuit" });
    const { jeton } = await monde.casDUsage.creerPartage.executer(identite, {
      cible: { type: "son", id: son.id },
    });
    expect((await monde.casDUsage.lireArtiste.executer(slug)).partageAvecToi).toBeUndefined();
    const vue = await monde.casDUsage.lireArtiste.executer(slug, jeton);
    expect(vue.partageAvecToi).toMatchObject({ cible: "son", titre: "Minuit", pochette: null });
    expect((await monde.casDUsage.lireArtiste.executer(slug, "inconnu")).partageAvecToi).toBeNull();

    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    const profilAutre = await monde.depots.artistes.trouverParCompte(autre.id);
    if (profilAutre === null) throw new Error("Profil absent");
    const chezAutre = await monde.casDUsage.lireArtiste.executer(profilAutre.slug, jeton);
    expect(chezAutre.partageAvecToi).toBeNull();

    await monde.casDUsage.revoquerPartage.executer(identite, jeton);
    expect((await monde.casDUsage.lireArtiste.executer(slug, jeton)).partageAvecToi).toBeNull();
  });

  it("404 pour une adresse inconnue ou un compte en cours de suppression (R17)", async () => {
    await expect(monde.casDUsage.lireArtiste.executer("personne" as Slug)).rejects.toThrow(
      RessourceIntrouvable,
    );
    await monde.casDUsage.demanderSuppressionCompte.executer(identite, {
      confirmation: "SUPPRIMER",
    });
    await expect(monde.casDUsage.lireArtiste.executer(slug)).rejects.toThrow(RessourceIntrouvable);
    await expect(
      monde.casDUsage.listerSonsArtiste.executer(slug, "-publieLe", PAGE),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});

describe("modifier mon profil (lignes 26 à 28)", () => {
  it("enregistre les champs, et la nouvelle adresse remplace l'ancienne", async () => {
    const vue = await monde.casDUsage.modifierMonProfil.executer(identite, {
      nomScene: "  Nayan ",
      slug: "nayan-officiel" as Slug,
      ville: "Toulouse",
      genres: ["rap", "pop"],
      bio: "Voix, prods, nuits blanches.",
      liens: [{ libelle: "Instagram", url: "https://instagram.com/nayan" }],
    });
    expect(vue.profil).toMatchObject({
      nomScene: "Nayan",
      ville: "Toulouse",
      genres: ["rap", "pop"],
    });
    await expect(monde.casDUsage.lireArtiste.executer(slug)).rejects.toThrow(RessourceIntrouvable);
    await expect(
      monde.casDUsage.lireArtiste.executer("nayan-officiel" as Slug),
    ).resolves.toMatchObject({ profil: { bio: "Voix, prods, nuits blanches." } });
  });

  it("409 pour l'adresse d'un autre artiste (R19), 422 hors des limites (R20)", async () => {
    const autre = await monde.artiste({ email: "autre@example.com" as never });
    const profilAutre = await monde.depots.artistes.trouverParCompte(autre.id);
    if (profilAutre === null) throw new Error("Profil absent");
    await expect(
      monde.casDUsage.modifierMonProfil.executer(identite, { slug: profilAutre.slug }),
    ).rejects.toThrow(AdresseDejaPrise);
    for (const modification of [
      { nomScene: "   " },
      { genres: ["rap", "Rap"] },
      { genres: ["a", "b", "c", "d", "e", "f"] },
      { bio: "x".repeat(301) },
      { liens: [{ libelle: "Site", url: "http://exemple.fr" }] },
    ]) {
      await expect(
        monde.casDUsage.modifierMonProfil.executer(identite, modification),
      ).rejects.toThrow(ValeursInvalides);
    }
  });

  it("réservé aux artistes (403)", async () => {
    const auditeur = monde.connecte(
      await monde.compte({
        email: "lea@example.com" as never,
        role: "auditeur",
        motDePasseHache: null,
      }),
    );
    await expect(
      monde.casDUsage.modifierMonProfil.executer(auditeur, { ville: "Lyon" }),
    ).rejects.toThrow(AccesRefuse);
  });

  it("remplace la photo et la bannière, reconnues par leur signature", async () => {
    const photo = await monde.casDUsage.remplacerImageProfil.executer(
      identite,
      "photo",
      flux(octetsPng()),
    );
    expect(photo.photoUrl).toContain(`artistes/${artiste.id}/photo`);
    const banniere = await monde.casDUsage.remplacerImageProfil.executer(
      identite,
      "banniere",
      flux(octetsPng()),
    );
    expect(banniere).toMatchObject({ photoUrl: expect.any(String) as string });
    expect(banniere.banniereUrl).toContain(`artistes/${artiste.id}/banniere`);
    await expect(
      monde.casDUsage.remplacerImageProfil.executer(identite, "photo", flux(new Uint8Array(32))),
    ).rejects.toThrow(FormatImageNonSupporte);
    expect(monde.reception.fichiers.every((fichier) => fichier.supprime)).toBe(true);
  });
});
