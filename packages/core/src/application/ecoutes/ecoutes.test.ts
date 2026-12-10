import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import {
  EcoutesMaxAtteint,
  NonAuthentifie,
  PartageRevoque,
  PositionHorsDuree,
  RessourceIntrouvable,
  SegmentDifferent,
  SonPasPret,
  ValeursInvalides,
  VersionInconnue,
} from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Compte, IdSon, Identite, Version } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let sonId: IdSon;
let principale: Version;
let mix2: Version;
let jeton: string;
let invite: Identite;

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  const cree = await monde.son(artiste);
  sonId = cree.son.id;
  principale = cree.principale;
  mix2 = await monde.version(cree.son, { libelle: "Mix 2", position: 1, dureeMs: 192_400 });
  const vue = await monde.casDUsage.creerPartage.executer(monde.connecte(artiste), {
    cible: { type: "son", id: sonId },
    ecoutesMax: 2,
  });
  jeton = vue.jeton;
  const { invite: cree2 } = await monde.casDUsage.creerInvite.executer(
    { jetonPartage: jeton },
    ANONYME,
  );
  invite = { compte: null, invite: { id: cree2.id } };
});

function ouvrir(identite = invite, surcharges = {}) {
  return monde.casDUsage.ouvrirEcoute.executer(identite, {
    sonId,
    jetonPartage: jeton,
    ...surcharges,
  });
}

describe("ouvrir une écoute (ligne 61)", () => {
  it("ouvre la principale, compte l'écoute et donne une URL signée de 5 minutes", async () => {
    const { ecoute, flux } = await ouvrir();

    expect(ecoute).toMatchObject({
      sonId,
      versionId: principale.id,
      inviteId: invite.invite?.id,
      compteId: null,
      positionMs: 0,
      segmentSuivant: 1,
    });
    expect(flux.url).toContain(principale.cleEcoute);
    expect(flux.expireLe.getTime() - monde.horloge.maintenant().getTime()).toBe(300_000);
    const partage = [...monde.depots.partages.lignes.values()][0];
    expect(partage?.ecoutesUtilisees).toBe(1);
  });

  it("R7 — marque la version écoutée : son fichier ne se remplacera plus", async () => {
    await ouvrir(invite, { versionId: mix2.id });
    expect(monde.depots.versions.lignes.get(mix2.id)?.ecouteeLe).toEqual(
      monde.horloge.maintenant(),
    );
  });

  it("préfère le compte connecté à l'invité", async () => {
    const auditeur = await monde.compte({
      role: "auditeur",
      email: "chloe@example.com" as Compte["email"],
      motDePasseHache: null,
    });
    const { ecoute } = await ouvrir({ ...monde.connecte(auditeur), invite: invite.invite });
    expect(ecoute).toMatchObject({ compteId: auditeur.id, inviteId: null });
  });

  it("demande une identité : session ou jeton d'invité", async () => {
    await expect(ouvrir(ANONYME)).rejects.toThrow(NonAuthentifie);
  });

  it("R10 — refuse au-delà du nombre d'écoutes, sans rien créer", async () => {
    await ouvrir();
    await ouvrir();
    await expect(ouvrir()).rejects.toThrow(EcoutesMaxAtteint);
    expect(monde.depots.ecoutes.lignes.size).toBe(2);
  });

  it("R10 — refuse un lien révoqué", async () => {
    await monde.casDUsage.revoquerPartage.executer(monde.connecte(artiste), jeton);
    await expect(ouvrir()).rejects.toThrow(PartageRevoque);
  });

  it("R11 — répond 404 pour un autre son que celui du lien, ou un jeton inconnu", async () => {
    const { son: autre } = await monde.son(artiste, { titre: "Brume" });
    await expect(ouvrir(invite, { sonId: autre.id })).rejects.toThrow(RessourceIntrouvable);
    await expect(ouvrir(invite, { jetonPartage: "inconnu" })).rejects.toThrow(RessourceIntrouvable);
    await expect(ouvrir(invite, { versionId: "v_00000000000000000000000099" })).rejects.toThrow(
      RessourceIntrouvable,
    );
  });

  it("R12 — refuse une version encore en traitement", async () => {
    const son = monde.depots.sons.lignes.get(sonId);
    if (son === undefined) throw new Error("son absent");
    const brouillon = await monde.version(son, { statut: "en_traitement", cleEcoute: null });
    await expect(ouvrir(invite, { versionId: brouillon.id })).rejects.toThrow(SonPasPret);
  });
});

describe("relire une écoute (ligne 62)", () => {
  it("renouvelle l'URL signée pour qui l'a ouverte, et pour lui seul", async () => {
    const { ecoute } = await ouvrir();
    monde.horloge.avancer(600_000);

    const relue = await monde.casDUsage.lireEcoute.executer(invite, ecoute.id);
    expect(relue.flux.expireLe.getTime()).toBe(monde.horloge.maintenant().getTime() + 300_000);

    await expect(monde.casDUsage.lireEcoute.executer(ANONYME, ecoute.id)).rejects.toThrow(
      RessourceIntrouvable,
    );
  });

  it("R10 — reste lisible sur un lien épuisé, plus sur un lien révoqué", async () => {
    const { ecoute } = await ouvrir();
    await ouvrir();
    await expect(monde.casDUsage.lireEcoute.executer(invite, ecoute.id)).resolves.toBeDefined();
    await monde.casDUsage.revoquerPartage.executer(monde.connecte(artiste), jeton);
    await expect(monde.casDUsage.lireEcoute.executer(invite, ecoute.id)).rejects.toThrow(
      PartageRevoque,
    );
  });
});

describe("changer de version en pleine écoute (ligne 63)", () => {
  it("bascule au même moment du son", async () => {
    const { ecoute } = await ouvrir();
    const vue = await monde.casDUsage.changerVersionEcoute.executer(invite, ecoute.id, {
      versionId: mix2.id,
      positionMs: 72_000,
    });
    expect(vue.ecoute).toMatchObject({ versionId: mix2.id, positionMs: 72_000 });
    expect(vue.flux.url).toContain(mix2.cleEcoute);
  });

  it("R14 — refuse une position hors de la durée, et une version d'un autre son", async () => {
    const { ecoute } = await ouvrir();
    await expect(
      monde.casDUsage.changerVersionEcoute.executer(invite, ecoute.id, {
        versionId: mix2.id,
        positionMs: 200_000,
      }),
    ).rejects.toThrow(PositionHorsDuree);
    const { principale: autre } = await monde.son(artiste, { titre: "Brume" });
    await expect(
      monde.casDUsage.changerVersionEcoute.executer(invite, ecoute.id, {
        versionId: autre.id,
        positionMs: 0,
      }),
    ).rejects.toThrow(VersionInconnue);
  });
});

describe("envoyer un segment (ligne 64)", () => {
  const contenu = (versionId: Version["id"], fin = 10_000) => ({
    versionId,
    passages: [{ debutMs: 0, finMs: fin }],
    positionMs: fin,
  });

  it("enregistre un premier envoi et avance l'écoute", async () => {
    const { ecoute } = await ouvrir();
    const recu = await monde.casDUsage.enregistrerSegment.executer(
      invite,
      ecoute.id,
      1,
      contenu(principale.id),
    );
    expect(recu.resultat).toBe("cree");
    expect(monde.depots.ecoutes.lignes.get(ecoute.id)).toMatchObject({
      positionMs: 10_000,
      segmentSuivant: 2,
    });
  });

  it("R13 — ignore un renvoi identique et refuse un contenu différent", async () => {
    const { ecoute } = await ouvrir();
    const executer = (fin?: number) =>
      monde.casDUsage.enregistrerSegment.executer(
        invite,
        ecoute.id,
        1,
        contenu(principale.id, fin),
      );
    await executer();
    monde.horloge.avancer(5000);

    const renvoi = await executer();
    expect(renvoi.resultat).toBe("identique");
    expect(monde.depots.segments.lignes.size).toBe(1);
    await expect(executer(12_000)).rejects.toThrow(SegmentDifferent);
  });

  it("un segment en retard ne fait pas reculer la position", async () => {
    const { ecoute } = await ouvrir();
    await monde.casDUsage.enregistrerSegment.executer(
      invite,
      ecoute.id,
      2,
      contenu(principale.id, 20_000),
    );
    await monde.casDUsage.enregistrerSegment.executer(
      invite,
      ecoute.id,
      1,
      contenu(principale.id, 10_000),
    );
    expect(monde.depots.ecoutes.lignes.get(ecoute.id)).toMatchObject({
      positionMs: 20_000,
      segmentSuivant: 3,
    });
  });

  it("R14 — refuse un passage hors du son ou à l'envers", async () => {
    const { ecoute } = await ouvrir();
    await expect(
      monde.casDUsage.enregistrerSegment.executer(
        invite,
        ecoute.id,
        1,
        contenu(principale.id, 999_999),
      ),
    ).rejects.toThrow(PositionHorsDuree);
    await expect(
      monde.casDUsage.enregistrerSegment.executer(invite, ecoute.id, 1, {
        versionId: principale.id,
        passages: [{ debutMs: 5000, finMs: 1000 }],
        positionMs: 1000,
      }),
    ).rejects.toThrow(ValeursInvalides);
  });

  it("répond 404 pour l'écoute de quelqu'un d'autre", async () => {
    const { ecoute } = await ouvrir();
    await expect(
      monde.casDUsage.enregistrerSegment.executer(
        { compte: null, invite: { id: "i_00000000000000000000000099" } },
        ecoute.id,
        1,
        contenu(principale.id),
      ),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});
