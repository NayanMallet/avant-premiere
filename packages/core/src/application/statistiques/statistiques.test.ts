import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { AccesRefuse, FiltreInvalide, RessourceIntrouvable } from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Compte, Identite, IdProjet, IdVersion, Son, Version } from "../../index.js";

let monde: Monde;
let artiste: Compte;
let nayan: Identite;
let son: Son;
let mix1: Version;
let mix2: Version;

const MINUTE = 60_000;
const HIER = new Date("2026-12-09T10:00:00Z");

/** Une écoute et son premier segment, posés tels que le lecteur les aurait envoyés. */
function ecouter(
  qui: string,
  passages: readonly [number, number, IdVersion?][],
  options: { anonyme?: boolean; le?: Date; sonId?: Son["id"] } = {},
): void {
  const id = monde.ids.generer("ecoute");
  const inviteId = monde.ids.generer("invite");
  monde.depots.invites.lignes.set(inviteId, {
    id: inviteId,
    empreinteJeton: `invite-${qui}`,
    partageId: "pa_00000000000000000000000000",
    prenom: null,
    anonyme: options.anonyme ?? false,
    compteId: null,
    creeLe: HIER,
  });
  const auditeur = [...monde.depots.invites.lignes.values()].find(
    (invite) => invite.empreinteJeton === `invite-${qui}`,
  );
  monde.depots.ecoutes.lignes.set(id, {
    id,
    sonId: options.sonId ?? son.id,
    versionId: mix1.id,
    partageId: "pa_00000000000000000000000000",
    compteId: null,
    inviteId: auditeur?.id ?? inviteId,
    positionMs: 0,
    segmentSuivant: passages.length + 1,
    ouverteLe: options.le ?? monde.horloge.maintenant(),
  });
  for (const [index, [debutMs, finMs, versionId]] of passages.entries()) {
    monde.depots.segments.lignes.set(`${id}#${String(index + 1)}`, {
      ecouteId: id,
      numero: index + 1,
      versionId: versionId ?? mix1.id,
      passages: [{ debutMs, finMs }],
      positionMs: finMs,
      recuLe: monde.horloge.maintenant(),
    });
  }
}

async function voterPour(version: Version, nombre: number): Promise<void> {
  const sondage = await monde.casDUsage.creerSondage.executer(nayan, {
    question: "Quel mix préfères-tu ?",
    options: [
      { libelle: "Mix 1", versionId: mix1.id },
      { libelle: "Mix 2", versionId: mix2.id },
    ],
  });
  const option = sondage.options.find(
    (candidate) => candidate.cible.type === "version" && candidate.cible.versionId === version.id,
  );
  for (let i = 0; i < nombre; i += 1) {
    monde.depots.votes.lignes.push({
      sondageId: sondage.id,
      optionId: option?.id ?? "o_",
      compteId: null,
      inviteId: monde.ids.generer("invite"),
      voteLe: monde.horloge.maintenant(),
    });
  }
}

beforeEach(async () => {
  monde = new Monde();
  artiste = await monde.artiste();
  nayan = monde.connecte(artiste);
  ({ son, principale: mix1 } = await monde.son(artiste, {}, { dureeMs: 3 * MINUTE }));
  mix2 = await monde.version(son, { libelle: "Mix 2", dureeMs: 3 * MINUTE });
});

describe("ligne 75 : les statistiques d'un son", () => {
  it("R21 : sous 5 auditeurs, pas assez de données ; tout est calculé quand même", async () => {
    ecouter("lea", [
      [0, 3 * MINUTE],
      [MINUTE, MINUTE + 15_000],
    ]);
    ecouter("tom", [[0, 30_000]], { anonyme: true });
    ecouter("tom", []);
    const stats = await monde.casDUsage.lireStatistiquesSon.executer(nayan, son.id, {
      versionId: null,
      depuis: null,
      jusqua: null,
    });
    expect(stats.resume).toMatchObject({
      ecoutes: 3,
      auditeurs: 2,
      auditeursAnonymes: 1,
      tauxEcouteComplete: 0.5,
      reecoutes: 1,
      assezDeDonnees: false,
    });
    expect(stats.lecturesParPassage.valeurs).toHaveLength(180);
    expect(stats.lecturesParPassage.valeurs[60]).toBe(2);
    expect(stats.pic).toEqual({ debutMs: 0, finMs: 15_000, lectures: 2 });
    expect(stats.retention[0]).toEqual({ positionMs: 0, part: 1 });
    expect(stats.retention[100]).toEqual({ positionMs: 100_000, part: 0.5 });
  });

  it("filtre par version et par période", async () => {
    ecouter("lea", [
      [0, MINUTE],
      [MINUTE, 3 * MINUTE, "v_mix2"],
    ]);
    ecouter("tom", [[0, 3 * MINUTE]], { le: HIER });
    const versionDeux = await monde.casDUsage.lireStatistiquesSon.executer(nayan, son.id, {
      versionId: mix1.id,
      depuis: new Date("2026-12-10T00:00:00Z"),
      jusqua: null,
    });
    expect(versionDeux.resume).toMatchObject({ ecoutes: 1, tauxEcouteComplete: 0 });
    await expect(
      monde.casDUsage.lireStatistiquesSon.executer(nayan, son.id, {
        versionId: "v_inconnue",
        depuis: null,
        jusqua: null,
      }),
    ).rejects.toThrow(RessourceIntrouvable);
    await expect(
      monde.casDUsage.lireStatistiquesSon.executer(nayan, son.id, {
        versionId: null,
        depuis: new Date("2026-12-10T00:00:00Z"),
        jusqua: HIER,
      }),
    ).rejects.toThrow(FiltreInvalide);
  });

  it("réservées à l'artiste du son", async () => {
    const auditeur = await monde.compte({ role: "auditeur", email: "lea@example.com" as never });
    const filtres = { versionId: null, depuis: null, jusqua: null };
    await expect(
      monde.casDUsage.lireStatistiquesSon.executer(monde.connecte(auditeur), son.id, filtres),
    ).rejects.toThrow(AccesRefuse);
    const autre = await monde.artiste({ email: "autre@example.com" as never });
    await expect(
      monde.casDUsage.lireStatistiquesSon.executer(monde.connecte(autre), son.id, filtres),
    ).rejects.toThrow(RessourceIntrouvable);
    // Sans session : 404, la ligne 70 n'a pas de 401 (M7).
    await expect(
      monde.casDUsage.lireStatistiquesSon.executer(ANONYME, son.id, filtres),
    ).rejects.toThrow(RessourceIntrouvable);
    await expect(monde.casDUsage.comparerVersions.executer(ANONYME, son.id, null)).rejects.toThrow(
      RessourceIntrouvable,
    );
    await expect(
      monde.casDUsage.comparerVersions.executer(monde.connecte(auditeur), son.id, null),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});

describe("ligne 76 : comparer les versions", () => {
  it("met les versions côte à côte, votes compris", async () => {
    ecouter("lea", [[0, 3 * MINUTE]]);
    ecouter("tom", [[0, MINUTE, mix2.id]]);
    await voterPour(mix2, 3);
    const versions = await monde.casDUsage.comparerVersions.executer(nayan, son.id, null);
    expect(
      versions.map((version) => [
        version.libelle,
        version.resume.ecoutes,
        version.resume.tauxEcouteComplete,
        version.resume.votes,
      ]),
    ).toEqual([
      ["Mix 1", 1, 1, 0],
      ["Mix 2", 1, 0, 3],
    ]);
    const seule = await monde.casDUsage.comparerVersions.executer(nayan, son.id, [
      mix2.id,
      mix2.id,
    ]);
    expect(seule.map((version) => version.versionId)).toEqual([mix2.id]);
  });

  it("422 filtre-invalide : une version d'un autre son, ou plus de quatre", async () => {
    await expect(
      monde.casDUsage.comparerVersions.executer(nayan, son.id, ["v_autre"]),
    ).rejects.toThrow(FiltreInvalide);
    const autres = await Promise.all(
      [3, 4, 5].map((n) => monde.version(son, { libelle: `Mix ${String(n)}` })),
    );
    await expect(
      monde.casDUsage.comparerVersions.executer(nayan, son.id, [
        mix1.id,
        mix2.id,
        ...autres.map((version) => version.id),
      ]),
    ).rejects.toThrow(FiltreInvalide);
    expect(await monde.casDUsage.comparerVersions.executer(nayan, son.id, null)).toHaveLength(4);
  });
});

describe("lignes 51 et 52 : classement et statistiques d'un projet", () => {
  let projetId: IdProjet;
  let brume: Son;

  beforeEach(async () => {
    ({ son: brume } = await monde.son(artiste, { titre: "Brume" }, { dureeMs: 3 * MINUTE }));
    const { son: ecarte } = await monde.son(artiste, { titre: "Écarté" });
    ({
      projet: { id: projetId },
    } = await monde.casDUsage.creerProjet.executer(nayan, { titre: "Avant l'aube", type: "ep" }));
    await monde.casDUsage.remplacerSonsDuProjet.executer(nayan, projetId, [
      { sonId: brume.id, decision: "candidat" },
      { sonId: son.id, decision: "retenu" },
      { sonId: ecarte.id, decision: "ecarte" },
    ]);
    ecouter("lea", [[0, 3 * MINUTE]]);
    ecouter("tom", [[0, 3 * MINUTE]]);
    ecouter("lea", [[0, 30_000]], { sonId: brume.id });
    await voterPour(mix1, 2);
  });

  it("classe les sons non écartés selon le critère", async () => {
    const classement = await monde.casDUsage.lireClassement.executer(nayan, projetId, "global");
    expect(classement.elements.map((entree) => [entree.rang, entree.sonId])).toEqual([
      [1, son.id],
      [2, brume.id],
    ]);
    expect(classement.elements[0]?.score).toBe(67);
    expect(classement.calculeLe).toEqual(monde.horloge.maintenant());
  });

  it("additionne les sons du projet ; une personne compte une fois", async () => {
    const stats = await monde.casDUsage.lireStatistiquesProjet.executer(nayan, projetId, {
      depuis: null,
      jusqua: null,
    });
    expect(stats).toEqual({
      projetId,
      ecoutes: 3,
      auditeurs: 2,
      auditeursAnonymes: 0,
      tauxEcouteComplete: 0.667,
      votes: 2,
    });
  });
});
