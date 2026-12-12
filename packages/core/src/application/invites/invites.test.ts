import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import {
  AnonymatNonAutorise,
  NonAuthentifie,
  PartageExpire,
  PartageInconnu,
  PartageRevoque,
  TropDeRequetes,
  ValeursInvalides,
} from "../../domain/erreurs.js";
import { INVITES_MAX_PAR_HEURE } from "../../domain/invites/invite.js";
import { ANONYME } from "../identite.js";

import type { Identite } from "../identite.js";

const HIER = new Date("2026-12-10T09:00:00.000Z");

let monde: Monde;
beforeEach(() => {
  monde = new Monde();
});

describe("devenir invité d'un partage (ligne 21)", () => {
  it("crée un invité sans prénom ni choix d'anonymat présélectionné", async () => {
    const { invite, jeton } = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: monde.partage({}, "AutreLienAutreLienAutre1") },
      ANONYME,
    );

    expect(invite).toMatchObject({ prenom: null, anonyme: null, compteId: null });
    expect(jeton).not.toBeNull();
    expect(invite.empreinteJeton).toBe(monde.jetons.empreinte(jeton ?? ""));
  });

  it("garde le prénom et le choix d'anonymat donnés dès l'arrivée", async () => {
    const { invite } = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: monde.partage(), prenom: "Chloé", anonyme: false },
      ANONYME,
    );
    expect(invite).toMatchObject({ prenom: "Chloé", anonyme: false });
  });

  it("garde l'identité d'un appareil déjà reconnu au lieu d'en créer une autre", async () => {
    const jetonPartage = monde.partage();
    const premier = await monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME);
    const identite: Identite = { compte: null, invite: { id: premier.invite.id } };

    const second = await monde.casDUsage.creerInvite.executer(
      { jetonPartage, prenom: "Chloé" },
      identite,
    );

    expect(second.invite.id).toBe(premier.invite.id);
    expect(second.invite.prenom).toBe("Chloé");
    expect(second.jeton).toBeNull();
    expect(monde.depots.invites.lignes.size).toBe(1);
  });

  it("crée un nouvel invité si l'appareil présente un invité disparu", async () => {
    const identite: Identite = { compte: null, invite: { id: "i_00000000000000000000000099" } };
    const { jeton } = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: monde.partage({}, "AutreLienAutreLienAutre1") },
      identite,
    );
    expect(jeton).not.toBeNull();
  });

  it("R10 — refuse un jeton qui ne correspond à aucun partage", async () => {
    await expect(
      monde.casDUsage.creerInvite.executer({ jetonPartage: "inconnu" }, ANONYME),
    ).rejects.toThrow(PartageInconnu);
  });

  it("R10 — refuse un lien expiré en ne révélant que le nom de l'artiste", async () => {
    const jetonPartage = monde.partage({ expireLe: HIER, nomSceneArtiste: "Nayan" });
    const promesse = monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME);
    await expect(promesse).rejects.toThrow(PartageExpire);
    await expect(promesse).rejects.toMatchObject({ nomScene: "Nayan" });
  });

  it("R10 — refuse un lien révoqué", async () => {
    const jetonPartage = monde.partage({ revoqueLe: HIER });
    await expect(monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME)).rejects.toThrow(
      PartageRevoque,
    );
  });

  it("R10 — laisse s'identifier sur un lien épuisé : c'est l'écoute qui sera refusée", async () => {
    const jetonPartage = monde.partage({ ecoutesMax: 1, ecoutesUtilisees: 1 });
    await expect(
      monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME),
    ).resolves.toBeDefined();
  });

  it("R15 — refuse l'anonymat si le partage ne l'autorise pas", async () => {
    const jetonPartage = monde.partage({ anonymatAutorise: false });
    await expect(
      monde.casDUsage.creerInvite.executer({ jetonPartage, anonyme: true }, ANONYME),
    ).rejects.toThrow(ValeursInvalides);
  });
});

describe("bourrage d'invités sur un même lien (OWASP API6)", () => {
  async function remplir(jetonPartage: string, nombre = INVITES_MAX_PAR_HEURE): Promise<void> {
    for (let index = 0; index < nombre; index += 1) {
      await monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME);
    }
  }

  it("refuse un nouvel invité au-delà de la limite horaire du partage", async () => {
    const jetonPartage = monde.partage();
    await remplir(jetonPartage);

    const essai = monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME);

    await expect(essai).rejects.toBeInstanceOf(TropDeRequetes);
    await expect(essai).rejects.toMatchObject({ reessaiDansSecondes: 900 });
  });

  it("accepte de nouveau une heure plus tard, et sur un autre lien aussitôt", async () => {
    const jetonPartage = monde.partage();
    await remplir(jetonPartage);

    const autreLien = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: monde.partage({}, "AutreLienAutreLienAutre1") },
      ANONYME,
    );
    monde.horloge.avancer(60 * 60_000 + 1);
    const uneHeurePlusTard = await monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME);

    expect(autreLien.jeton).not.toBeNull();
    expect(uneHeurePlusTard.jeton).not.toBeNull();
  });

  it("laisse un appareil déjà reconnu revenir, même limite atteinte", async () => {
    const jetonPartage = monde.partage();
    const { invite } = await monde.casDUsage.creerInvite.executer({ jetonPartage }, ANONYME);
    await remplir(jetonPartage, INVITES_MAX_PAR_HEURE - 1);
    const identite: Identite = { compte: null, invite: { id: invite.id } };

    await expect(
      monde.casDUsage.creerInvite.executer({ jetonPartage, prenom: "Léa" }, identite),
    ).resolves.toMatchObject({ jeton: null });
  });
});

describe("choisir mon prénom ou l'anonymat (ligne 22)", () => {
  async function invite(anonymatAutorise = true): Promise<Identite> {
    const { invite: cree } = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: monde.partage({ anonymatAutorise }) },
      ANONYME,
    );
    return { compte: null, invite: { id: cree.id } };
  }

  it("enregistre le prénom choisi", async () => {
    const identite = await invite();
    const modifie = await monde.casDUsage.modifierMonInvite.executer(identite, {
      prenom: "Chloé",
      anonyme: false,
    });
    expect(modifie).toMatchObject({ prenom: "Chloé", anonyme: false });
  });

  it("R15 — accepte l'anonymat quand le partage l'autorise", async () => {
    const identite = await invite(true);
    const modifie = await monde.casDUsage.modifierMonInvite.executer(identite, { anonyme: true });
    expect(modifie.anonyme).toBe(true);
  });

  it("R15 — refuse l'anonymat quand le partage demande le prénom", async () => {
    const identite = await invite(false);
    await expect(
      monde.casDUsage.modifierMonInvite.executer(identite, { anonyme: true }),
    ).rejects.toThrow(AnonymatNonAutorise);
  });

  it("refuse une personne qui n'est pas invitée", async () => {
    await expect(
      monde.casDUsage.modifierMonInvite.executer(ANONYME, { prenom: "X" }),
    ).rejects.toThrow(NonAuthentifie);
  });

  it("refuse un invité disparu", async () => {
    const identite: Identite = { compte: null, invite: { id: "i_00000000000000000000000099" } };
    await expect(
      monde.casDUsage.modifierMonInvite.executer(identite, { prenom: "X" }),
    ).rejects.toThrow(NonAuthentifie);
  });
});
