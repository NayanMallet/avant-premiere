import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { RessourceIntrouvable, SonPasPret } from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Compte, IdProjet, Identite, Son } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let nayan: Identite;
let minuit: Son;
let brume: Son;
let retour: Son;
let projetId: IdProjet;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  nayan = monde.connecte(artiste);
  ({ son: minuit } = await monde.son(artiste));
  ({ son: brume } = await monde.son(artiste, { titre: "Brume" }));
  ({ son: retour } = await monde.son(artiste, { titre: "Retour" }));
  const { projet } = await monde.casDUsage.creerProjet.executer(nayan, {
    titre: "Avant l'aube",
    type: "ep",
  });
  projetId = projet.id;
  await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, projetId, [
    { sonId: brume.id, decision: "retenu" },
    { sonId: retour.id, decision: "ecarte" },
    { sonId: minuit.id, decision: "candidat" },
  ]);
});

function partagerLeProjet(identite = nayan) {
  return monde.casDUsage.creerPartage.executer(identite, {
    cible: { type: "projet", id: projetId },
  });
}

async function inviteDuLien(jeton: string): Promise<Identite> {
  const { invite } = await monde.casDUsage.creerInvite.executer({ jetonPartage: jeton }, ANONYME);
  return { compte: null, invite: { id: invite.id } };
}

describe("partager un projet (ligne 55, cible projet)", () => {
  it("crée le lien, puis montre aux proches les sons non écartés dans l'ordre", async () => {
    const { jeton, partage } = await partagerLeProjet();
    expect(partage.cible).toEqual({ type: "projet", id: projetId });

    const vue = await monde.casDUsage.ouvrirPartage.executer(jeton);

    if (vue.cible.type !== "projet") throw new Error("cible inattendue");
    expect(vue.cible.projet.titre).toBe("Avant l'aube");
    expect(vue.cible.sons.map(({ son }) => son.titre)).toEqual(["Brume", "Minuit sur la Garonne"]);
    expect(vue.cible.sons[0]?.dureeMs).toBe(192_000);
  });

  it("laisse de côté un son qui n'est pas prêt", async () => {
    const principale = monde.depots.versions.lignes.get(minuit.versionPrincipaleId);
    if (principale === undefined) throw new Error("principale absente");
    monde.depots.versions.lignes.set(principale.id, { ...principale, statut: "en_traitement" });
    const { jeton } = await partagerLeProjet();

    const vue = await monde.casDUsage.ouvrirPartage.executer(jeton);

    expect(vue.cible.type === "projet" && vue.cible.sons.map(({ son }) => son.id)).toEqual([
      brume.id,
    ]);
  });

  it("refuse un projet sans aucun son prêt à écouter", async () => {
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, projetId, [
      { sonId: retour.id, decision: "ecarte" },
    ]);
    await expect(partagerLeProjet()).rejects.toThrow(SonPasPret);
  });

  it("répond 404 pour le projet d'un autre artiste", async () => {
    const autre = monde.connecte(await monde.artiste({ email: "autre@example.com" as never }));
    await expect(partagerLeProjet(autre)).rejects.toThrow(RessourceIntrouvable);
  });

  it("ouvre l'écoute d'un son du projet, jamais celle d'un son écarté", async () => {
    const { jeton } = await partagerLeProjet();
    const proche = await inviteDuLien(jeton);

    const { ecoute } = await monde.casDUsage.ouvrirEcoute.executer(proche, {
      sonId: minuit.id,
      jetonPartage: jeton,
    });
    expect(ecoute.sonId).toBe(minuit.id);
    await expect(
      monde.casDUsage.ouvrirEcoute.executer(proche, { sonId: retour.id, jetonPartage: jeton }),
    ).rejects.toThrow(RessourceIntrouvable);
  });

  it("laisse le proche commenter un son du projet, pas un son écarté", async () => {
    const { jeton } = await partagerLeProjet();
    const proche = await inviteDuLien(jeton);
    const demande = { texte: "Superbe intro.", positionMs: 1000, anonyme: true };

    const commentaire = await monde.casDUsage.commenterSon.executer(proche, brume.id, {
      ...demande,
      versionId: brume.versionPrincipaleId,
    });
    expect(commentaire.sonId).toBe(brume.id);
    await expect(
      monde.casDUsage.commenterSon.executer(proche, retour.id, {
        ...demande,
        versionId: retour.versionPrincipaleId,
      }),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});
