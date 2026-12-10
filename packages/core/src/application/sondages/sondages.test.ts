import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import {
  AccesRefuse,
  DejaVote,
  OptionInconnue,
  PartageExpire,
  PositionHorsDuree,
  RessourceIntrouvable,
  ResultatsNonVisibles,
  SondageClos,
  SondageDejaClos,
  ValeursInvalides,
} from "../../domain/erreurs.js";

import type {
  Compte,
  DemandeCreationSondage,
  Identite,
  Partage,
  Son,
  Sondage,
  Version,
} from "../../index.js";

let monde: Monde;
let artiste: Compte;
let son: Son;
let mix1: Version;
let mix2: Version;
let sondage: Sondage;
let partage: Partage;
let lea: Identite;

function creer(demande: Partial<DemandeCreationSondage> = {}, identite?: Identite) {
  return monde.casDUsage.creerSondage.executer(identite ?? monde.connecte(artiste), {
    question: "Quel mix préfères-tu ?",
    options: [
      { libelle: "Mix 1 · basse ronde", versionId: mix1.id },
      { libelle: "Mix 2 · voix en avant", versionId: mix2.id },
    ],
    ...demande,
  });
}

async function partagerAvec(id: Sondage["id"], surcharges: Partial<Partage> = {}) {
  const vue = await monde.casDUsage.creerPartage.executer(monde.connecte(artiste), {
    cible: { type: "son", id: son.id },
    sondageId: id,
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
  son = cree.son;
  mix1 = cree.principale;
  mix2 = await monde.version(son, { libelle: "Mix 2", position: 1 });
  sondage = await creer();
  partage = await partagerAvec(sondage.id);
  lea = (await monde.invite(partage.id)).identite;
});

const [premiere, seconde] = [0, 1];

function optionId(index: number): Sondage["options"][number]["id"] {
  const option = sondage.options[index];
  if (option === undefined) throw new Error("Option absente.");
  return option.id;
}

describe("créer un sondage (ligne 68)", () => {
  it("crée un sondage ouvert, résultats après vote par défaut", () => {
    expect(sondage).toMatchObject({
      question: "Quel mix préfères-tu ?",
      aveugle: false,
      clotureLe: null,
      closLe: null,
      resultatsVisibles: "apres_vote",
    });
    expect(sondage.options.map((option) => option.cible)).toEqual([
      { type: "version", versionId: mix1.id },
      { type: "version", versionId: mix2.id },
    ]);
  });

  it("R14 — un extrait doit finir après son début et tenir dans le son", async () => {
    const extrait = (debutMs: number, finMs: number) =>
      creer({
        options: [
          { libelle: "Intro", sonId: son.id, debutMs, finMs },
          { libelle: "Refrain", sonId: son.id, debutMs: 60_000, finMs: 90_000 },
        ],
      });

    await expect(extrait(0, 30_000)).resolves.toMatchObject({ question: "Quel mix préfères-tu ?" });
    await expect(extrait(30_000, 10_000)).rejects.toThrow(ValeursInvalides);
    await expect(extrait(180_000, 200_000)).rejects.toThrow(PositionHorsDuree);
  });

  it("R20 — refuse une seule option, une clôture passée, une version d'un autre artiste", async () => {
    await expect(creer({ options: [{ libelle: "Seul", versionId: mix1.id }] })).rejects.toThrow(
      ValeursInvalides,
    );
    await expect(creer({ clotureLe: new Date("2020-01-01T00:00:00Z") })).rejects.toThrow(
      ValeursInvalides,
    );
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    await expect(creer({}, monde.connecte(autre))).rejects.toThrow(RessourceIntrouvable);
  });
});

describe("voter (lignes 70 à 72)", () => {
  it("R1 — un vote par personne : le second répond 409, le changement remplace", async () => {
    await monde.casDUsage.voter.executer(lea, sondage.id, optionId(premiere));

    await expect(
      monde.casDUsage.voter.executer(lea, sondage.id, optionId(seconde)),
    ).rejects.toThrow(DejaVote);
    await monde.casDUsage.changerVote.executer(lea, sondage.id, optionId(seconde));
    const resultats = await monde.casDUsage.lireResultats.executer(lea, sondage.id);
    expect(resultats.votants).toBe(1);
    expect(resultats.options.map((option) => option.votes)).toEqual([0, 1]);
  });

  it("changer un vote qu'on n'a pas donné répond 404 ; une option étrangère 422", async () => {
    await expect(
      monde.casDUsage.changerVote.executer(lea, sondage.id, optionId(premiere)),
    ).rejects.toThrow(RessourceIntrouvable);
    await expect(
      monde.casDUsage.voter.executer(lea, sondage.id, "o_00000000000000000000000000"),
    ).rejects.toThrow(OptionInconnue);
  });

  it("R2 — un sondage clos n'accepte plus ni vote ni changement", async () => {
    await monde.casDUsage.voter.executer(lea, sondage.id, optionId(premiere));
    await monde.casDUsage.cloreSondage.executer(monde.connecte(artiste), sondage.id);
    const { identite: tom } = await monde.invite(partage.id);

    await expect(
      monde.casDUsage.voter.executer(tom, sondage.id, optionId(premiere)),
    ).rejects.toThrow(SondageClos);
    await expect(
      monde.casDUsage.changerVote.executer(lea, sondage.id, optionId(seconde)),
    ).rejects.toThrow(SondageClos);
  });

  it("R10 — un lien expiré répond 410 ; l'artiste ne vote pas à son propre sondage", async () => {
    monde.horloge.avancer(8 * 86_400_000);

    await expect(monde.casDUsage.lireSondage.executer(lea, sondage.id)).rejects.toThrow(
      PartageExpire,
    );
    await expect(
      monde.casDUsage.voter.executer(monde.connecte(artiste), sondage.id, optionId(premiere)),
    ).rejects.toThrow(AccesRefuse);
  });

  it("un proche sans partage vers ce sondage ne le voit pas (404)", async () => {
    const autre = await monde.casDUsage.creerPartage.executer(monde.connecte(artiste), {
      cible: { type: "son", id: son.id },
    });
    const { identite: tom } = await monde.invite(autre.partage.id);

    await expect(monde.casDUsage.lireSondage.executer(tom, sondage.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
  });

  it("à l'aveugle, chaque votant voit des lettres, dans un ordre stable qui lui est propre", async () => {
    const aveugle = await creer({ aveugle: true });
    const partageAveugle = await partagerAvec(aveugle.id);
    const votants: Identite[] = [];
    for (let index = 0; index < 6; index += 1) {
      votants.push((await monde.invite(partageAveugle.id)).identite);
    }

    const vues = await Promise.all(
      votants.map((votant) => monde.casDUsage.lireSondage.executer(votant, aveugle.id)),
    );
    for (const vue of vues) {
      expect(vue.options.map((option) => option.libelle)).toEqual(["Option A", "Option B"]);
    }
    const ordres = new Set(vues.map((vue) => vue.options.map((option) => option.id).join()));
    expect(ordres.size).toBe(2);
    const relu = await monde.casDUsage.lireSondage.executer(votants[0] ?? lea, aveugle.id);
    expect(relu.options).toEqual(vues[0]?.options);
  });
});

describe("résultats et clôture (lignes 73 et 74)", () => {
  it("R3 — un proche ne voit les résultats qu'après son vote ; l'artiste toujours", async () => {
    await expect(monde.casDUsage.lireResultats.executer(lea, sondage.id)).rejects.toThrow(
      ResultatsNonVisibles,
    );
    await monde.casDUsage.voter.executer(lea, sondage.id, optionId(premiere));

    const vue = await monde.casDUsage.lireSondage.executer(lea, sondage.id);
    expect(vue).toMatchObject({ resultatsVisibles: true, vote: { optionId: optionId(premiere) } });
    await expect(
      monde.casDUsage.lireResultats.executer(monde.connecte(artiste), sondage.id),
    ).resolves.toMatchObject({ votants: 1, statut: "ouvert" });
  });

  it("R3 — réservés à l'artiste, ils restent cachés même après le vote", async () => {
    const prive = await creer({ resultatsVisibles: "artiste" });
    const partagePrive = await partagerAvec(prive.id);
    const { identite: tom } = await monde.invite(partagePrive.id);
    await monde.casDUsage.voter.executer(tom, prive.id, prive.options[0]?.id ?? "");

    await expect(monde.casDUsage.lireResultats.executer(tom, prive.id)).rejects.toThrow(
      ResultatsNonVisibles,
    );
  });

  it("clore deux fois répond 409 ; la liste filtre ouverts et clos", async () => {
    const autre = await creer({ question: "Quelle intro ?" });
    const cloture = await monde.casDUsage.cloreSondage.executer(
      monde.connecte(artiste),
      sondage.id,
    );

    expect(cloture).toMatchObject({ sondageId: sondage.id, votants: 0 });
    await expect(
      monde.casDUsage.cloreSondage.executer(monde.connecte(artiste), sondage.id),
    ).rejects.toThrow(SondageDejaClos);
    const ouverts = await monde.casDUsage.listerSondages.executer(
      monde.connecte(artiste),
      "ouvert",
      { page: 1, limit: 20 },
    );
    expect(ouverts.elements.map((ligne) => ligne.sondage.id)).toEqual([autre.id]);
  });

  it("une date de clôture passée ferme le sondage d'elle-même", async () => {
    const date = await creer({
      clotureLe: new Date(monde.horloge.maintenant().getTime() + 60_000),
    });
    const partageDate = await partagerAvec(date.id);
    const { identite: tom } = await monde.invite(partageDate.id);
    monde.horloge.avancer(120_000);

    await expect(
      monde.casDUsage.voter.executer(tom, date.id, date.options[0]?.id ?? ""),
    ).rejects.toThrow(SondageClos);
    await expect(
      monde.casDUsage.cloreSondage.executer(monde.connecte(artiste), date.id),
    ).rejects.toThrow(SondageDejaClos);
  });
});

describe("créer un partage avec un sondage (ligne 55)", () => {
  it("refuse le sondage d'un autre artiste (404)", async () => {
    const autre = await monde.artiste({ email: "autre@example.com" as Compte["email"] });
    const { son: sonAutre, principale } = await monde.son(autre);
    const mixAutre = await monde.version(sonAutre, { libelle: "B" });
    const sondageAutre = await creer(
      {
        options: [
          { libelle: "A", versionId: principale.id },
          { libelle: "B", versionId: mixAutre.id },
        ],
      },
      monde.connecte(autre),
    );

    await expect(partagerAvec(sondageAutre.id)).rejects.toThrow(RessourceIntrouvable);
  });
});
