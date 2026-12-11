import { beforeEach, describe, expect, it } from "vitest";

import { Monde, MOT_DE_PASSE_TEST } from "../../../test/fakes/index.js";
import {
  EmailDejaUtilise,
  LienExpire,
  MotDePasseIncorrect,
  NonAuthentifie,
  RessourceIntrouvable,
  ValeursInvalides,
} from "../../domain/erreurs.js";
import { DUREE_LIEN_CONNEXION_MS } from "../../domain/sessions/lien-connexion.js";
import { ANONYME } from "../identite.js";

import type { Compte } from "../../domain/comptes/compte.js";
import type { Email } from "../../domain/valeurs/email.js";
import type { Identite } from "../identite.js";

const NOUVEAU = "une autre phrase de passe";

let monde: Monde;
let compte: Compte;
beforeEach(async () => {
  monde = new Monde();
  compte = await monde.artiste();
});

/** Ouvre une vraie session et rend l'identité qui la porte. */
async function connecter(): Promise<Identite> {
  const { session } = await monde.casDUsage.ouvrirSession.executer({
    email: compte.email,
    motDePasse: MOT_DE_PASSE_TEST,
  });
  const { compte: connecte } = monde.connecte(compte);
  if (connecte === null) throw new Error("Identité sans compte.");
  return { compte: { ...connecte, sessionId: session.id }, invite: null };
}

describe("changer de mot de passe (ligne 8)", () => {
  it("prouve l'ancien, hache le nouveau et ferme les autres sessions", async () => {
    await connecter();
    const courante = await connecter();
    expect(monde.depots.sessions.lignes.size).toBe(2);

    await monde.casDUsage.changerMotDePasse.executer(courante, {
      ancien: MOT_DE_PASSE_TEST,
      nouveau: NOUVEAU,
    });

    expect(monde.depots.comptes.lignes.get(compte.id)?.motDePasseHache).toBe(`hache(${NOUVEAU})`);
    expect([...monde.depots.sessions.lignes.keys()]).toEqual([courante.compte?.sessionId]);
  });

  it("422 mot-de-passe-incorrect : un mauvais ancien, ou un compte sans mot de passe", async () => {
    const identite = await connecter();
    await expect(
      monde.casDUsage.changerMotDePasse.executer(identite, {
        ancien: "pas le bon du tout",
        nouveau: NOUVEAU,
      }),
    ).rejects.toThrow(MotDePasseIncorrect);

    const auditeur = await monde.compte({
      email: "lea@example.com" as Email,
      role: "auditeur",
      motDePasseHache: null,
    });
    await expect(
      monde.casDUsage.changerMotDePasse.executer(monde.connecte(auditeur), {
        ancien: MOT_DE_PASSE_TEST,
        nouveau: NOUVEAU,
      }),
    ).rejects.toThrow(MotDePasseIncorrect);
  });

  it("refuse un nouveau mot de passe trop court, sur le champ /nouveau", async () => {
    const erreur = await monde.casDUsage.changerMotDePasse
      .executer(await connecter(), { ancien: MOT_DE_PASSE_TEST, nouveau: "court" })
      .catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ValeursInvalides);
    expect((erreur as ValeursInvalides).erreurs[0]?.pointeur).toBe("/nouveau");
  });

  it("exige une session", async () => {
    await expect(
      monde.casDUsage.changerMotDePasse.executer(ANONYME, { ancien: "x", nouveau: NOUVEAU }),
    ).rejects.toThrow(NonAuthentifie);
  });
});

describe("changer d'adresse e-mail (lignes 9 et 10)", () => {
  const ADRESSE = "nouvelle@example.com";

  function jetonEnvoye(): string {
    const url = monde.messagerie.confirmationsEmail.at(-1)?.url ?? "";
    return url.slice(url.lastIndexOf("/") + 1);
  }

  it("envoie un lien à la nouvelle adresse ; l'ancienne reste active jusqu'au clic", async () => {
    await monde.casDUsage.changerEmail.executer(monde.connecte(compte), {
      nouvelEmail: " Nouvelle@Example.com ",
    });

    expect(monde.messagerie.confirmationsEmail.at(-1)?.destinataire).toBe(ADRESSE);
    expect(monde.depots.comptes.lignes.get(compte.id)?.email).toBe("nayan@example.com");

    await monde.casDUsage.confirmerEmail.executer(jetonEnvoye());
    expect(monde.depots.comptes.lignes.get(compte.id)?.email).toBe(ADRESSE);
    // R18 : le lien ne sert qu'une fois.
    await expect(monde.casDUsage.confirmerEmail.executer(jetonEnvoye())).rejects.toThrow(
      LienExpire,
    );
  });

  it("409 : une adresse déjà prise par un compte", async () => {
    await monde.compte({ email: ADRESSE as Email });
    await expect(
      monde.casDUsage.changerEmail.executer(monde.connecte(compte), { nouvelEmail: ADRESSE }),
    ).rejects.toThrow(EmailDejaUtilise);
  });

  it("410 : un lien ouvert après 15 minutes, ou dont l'adresse a été prise entre-temps", async () => {
    await monde.casDUsage.changerEmail.executer(monde.connecte(compte), { nouvelEmail: ADRESSE });
    const perime = jetonEnvoye();
    monde.horloge.avancer(DUREE_LIEN_CONNEXION_MS);
    await expect(monde.casDUsage.confirmerEmail.executer(perime)).rejects.toThrow(LienExpire);

    await monde.casDUsage.changerEmail.executer(monde.connecte(compte), { nouvelEmail: ADRESSE });
    await monde.compte({ email: ADRESSE as Email });
    await expect(monde.casDUsage.confirmerEmail.executer(jetonEnvoye())).rejects.toThrow(
      LienExpire,
    );
  });

  it("404 : un jeton inconnu", async () => {
    await expect(monde.casDUsage.confirmerEmail.executer("inconnu")).rejects.toThrow(
      RessourceIntrouvable,
    );
  });
});
