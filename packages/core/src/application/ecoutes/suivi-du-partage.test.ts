import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { ANONYME } from "../identite.js";

import type { Compte, Identite, Partage, Son, Sondage, Version } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let son: Son;
let second: Son;
let principale: Version;
let sondage: Sondage;
let partage: Partage;
let lea: Identite;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  const cree = await monde.son(artiste);
  son = cree.son;
  principale = cree.principale;
  second = (await monde.son(artiste, { titre: "Brume" })).son;
  const mix2 = await monde.version(son, { libelle: "Mix 2", position: 1 });
  sondage = await monde.casDUsage.creerSondage.executer(monde.connecte(artiste), {
    question: "Quel mix préfères-tu ?",
    options: [
      { libelle: "Mix 1", versionId: principale.id },
      { libelle: "Mix 2", versionId: mix2.id },
    ],
  });
  const { projet } = await monde.casDUsage.creerProjet.executer(monde.connecte(artiste), {
    titre: "EP",
    type: "ep",
  });
  await monde.casDUsage.remplacerSonsDuProjet.executer(monde.connecte(artiste), projet.id, [
    { sonId: son.id, decision: "retenu" },
    { sonId: second.id, decision: "candidat" },
  ]);
  const vue = await monde.casDUsage.creerPartage.executer(monde.connecte(artiste), {
    cible: { type: "projet", id: projet.id },
    sondageId: sondage.id,
  });
  const trouve = await monde.depots.partages.trouverParId(vue.partage.id);
  if (trouve === null) throw new Error("Partage introuvable.");
  partage = trouve;
  lea = (await monde.invite(partage.id)).identite;
  jeton = vue.jeton;
});

let jeton: string;

function lire(identite: Identite = lea) {
  return monde.casDUsage.lireSuiviDuPartage.executer(jeton, identite);
}

async function ecouter(sonId: Son["id"], versionId: Version["id"], finMs: number) {
  const { ecoute } = await monde.casDUsage.ouvrirEcoute.executer(lea, {
    sonId,
    jetonPartage: jeton,
  });
  await monde.casDUsage.enregistrerSegment.executer(lea, ecoute.id, 1, {
    versionId,
    passages: [{ debutMs: 0, finMs }],
    positionMs: finMs,
  });
  monde.horloge.avancer(60_000);
}

describe("suivi d'un proche sur un lien (écran 16)", () => {
  it("ne reconnaît personne sans cookie d'invité ni session", async () => {
    expect(await lire(ANONYME)).toBeNull();
  });

  it("liste les sons du lien, rien d'écouté au départ", async () => {
    const suivi = await lire();
    expect(suivi).toMatchObject({ inviteId: lea.invite?.id, vote: null, dernierSonId: null });
    expect(suivi?.sons.map((s) => s.sonId)).toEqual([son.id, second.id]);
    expect(suivi?.sons.every((s) => s.reprise === null && !s.ecouteComplete)).toBe(true);
  });

  it("donne la reprise, l'écoute complète, les commentaires, le vote et le dernier son", async () => {
    await ecouter(son.id, principale.id, 72_000);
    const versionSecond = (await monde.depots.versions.listerDuSon(second.id))[0];
    if (versionSecond === undefined) throw new Error("Version absente.");
    await ecouter(second.id, versionSecond.id, 190_000);
    await monde.casDUsage.commenterSon.executer(lea, son.id, {
      positionMs: 30_000,
      versionId: principale.id,
      texte: "Le refrain ici.",
    });
    const option = sondage.options[0];
    if (option === undefined) throw new Error("Option absente.");
    await monde.casDUsage.voter.executer(lea, sondage.id, option.id);

    const suivi = await lire();

    expect(suivi?.sons).toEqual([
      {
        sonId: son.id,
        reprise: { versionId: principale.id, positionMs: 72_000 },
        ecouteComplete: false,
        commentaires: 1,
      },
      {
        sonId: second.id,
        reprise: { versionId: versionSecond.id, positionMs: 190_000 },
        ecouteComplete: true,
        commentaires: 0,
      },
    ]);
    expect(suivi?.vote).toEqual({ sondageId: sondage.id, optionId: option.id });
    expect(suivi?.dernierSonId).toBe(second.id);
  });

  it("reconnaît un compte connecté, sans invité à rattacher", async () => {
    const compte = await monde.compte({
      role: "auditeur",
      prenom: "Tom" as never,
      email: "tom@example.com" as never,
    });
    const suivi = await lire(monde.connecte(compte));
    expect(suivi).toMatchObject({ prenom: "Tom", anonyme: false, inviteId: null });
  });

  it("ne reconnaît pas l'invité d'un autre lien ; n'offre plus de rattacher un invité rattaché", async () => {
    const autre = await monde.casDUsage.creerPartage.executer(monde.connecte(artiste), {
      cible: { type: "son", id: son.id },
    });
    const { identite: tom } = await monde.invite(autre.partage.id);
    expect(await lire(tom)).toBeNull();

    const id = lea.invite?.id;
    const invite = id === undefined ? null : await monde.depots.invites.trouverParId(id);
    if (invite === null) throw new Error("Invité introuvable.");
    const compte = await monde.compte({ role: "auditeur", email: "lea@example.com" as never });
    await monde.depots.invites.enregistrer({ ...invite, compteId: compte.id });
    expect((await lire())?.inviteId).toBeNull();
  });
});
