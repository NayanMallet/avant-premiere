import { beforeEach, describe, expect, it } from "vitest";

import { Monde, MOT_DE_PASSE_TEST } from "../../../test/fakes/index.js";
import {
  IdentifiantsInvalides,
  LienExpire,
  NonAuthentifie,
  RessourceIntrouvable,
} from "../../domain/erreurs.js";
import { DUREE_LIEN_CONNEXION_MS } from "../../domain/sessions/lien-connexion.js";
import { DUREE_SESSION_MS, INTERVALLE_PROLONGATION_MS } from "../../domain/sessions/session.js";
import { ANONYME } from "../identite.js";

import type { Email } from "../../domain/valeurs/email.js";

let monde: Monde;
beforeEach(() => {
  monde = new Monde();
});

describe("ouvrir une session (ligne 2)", () => {
  it("ouvre une session de 30 jours ; la base ne garde que l'empreinte du jeton", async () => {
    const compte = await monde.compte();

    const ouverte = await monde.casDUsage.ouvrirSession.executer({
      email: " Nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });

    expect(ouverte.compte).toEqual(compte);
    expect(ouverte.session.empreinteJeton).toBe(monde.jetons.empreinte(ouverte.jeton));
    expect(ouverte.session.expireLe.getTime() - monde.horloge.maintenant().getTime()).toBe(
      DUREE_SESSION_MS,
    );
    expect(monde.depots.sessions.lignes.size).toBe(1);
  });

  it("donne la même erreur pour un mauvais mot de passe…", async () => {
    await monde.compte();
    await expect(
      monde.casDUsage.ouvrirSession.executer({
        email: "nayan@example.com",
        motDePasse: "pas le bon mot de passe",
      }),
    ).rejects.toThrow(IdentifiantsInvalides);
  });

  it("… et pour une adresse inconnue, au même coût (vérification factice)", async () => {
    await expect(
      monde.casDUsage.ouvrirSession.executer({
        email: "inconnu@example.com",
        motDePasse: MOT_DE_PASSE_TEST,
      }),
    ).rejects.toThrow(IdentifiantsInvalides);
    expect(monde.hacheur.verificationsFactices).toBe(1);
  });

  it("refuse le mot de passe pour un auditeur, qui n'en a pas", async () => {
    await monde.compte({
      role: "auditeur",
      motDePasseHache: null,
      email: "lea@example.com" as Email,
    });
    await expect(
      monde.casDUsage.ouvrirSession.executer({
        email: "lea@example.com",
        motDePasse: MOT_DE_PASSE_TEST,
      }),
    ).rejects.toThrow(IdentifiantsInvalides);
  });

  it("change de jeton à la connexion et ferme la session présentée (pas de fixation)", async () => {
    await monde.compte();
    const premiere = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });

    const seconde = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
      jetonSessionActuel: premiere.jeton,
    });

    expect(seconde.jeton).not.toBe(premiere.jeton);
    expect([...monde.depots.sessions.lignes.keys()]).toEqual([seconde.session.id]);
  });

  it("ignore un jeton de session actuel inconnu", async () => {
    await monde.compte();
    await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
      jetonSessionActuel: "inconnu",
    });
    expect(monde.depots.sessions.lignes.size).toBe(1);
  });
});

describe("identifier la personne", () => {
  it("reconnaît le compte d'une session valide", async () => {
    const compte = await monde.compte();
    const { jeton, session } = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });

    const identite = await monde.casDUsage.identifier.executer({ session: jeton });

    expect(identite).toEqual({
      compte: {
        id: compte.id,
        role: "artiste",
        sessionId: session.id,
        sessionExpireLe: session.expireLe,
        sessionProlongee: false,
      },
      invite: null,
    });
  });

  it("ne reconnaît personne sans jeton ou avec un jeton inconnu", async () => {
    await expect(monde.casDUsage.identifier.executer({})).resolves.toEqual(ANONYME);
    await expect(
      monde.casDUsage.identifier.executer({ session: "x", invite: "y" }),
    ).resolves.toEqual(ANONYME);
  });

  it("supprime une session expirée et ne la reconnaît plus", async () => {
    await monde.compte();
    const { jeton } = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });
    monde.horloge.avancer(DUREE_SESSION_MS);

    const identite = await monde.casDUsage.identifier.executer({ session: jeton });

    expect(identite.compte).toBeNull();
    expect(monde.depots.sessions.lignes.size).toBe(0);
  });

  it("ne reconnaît pas une session dont le compte a disparu", async () => {
    const compte = await monde.compte();
    const { jeton } = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });
    monde.depots.comptes.lignes.delete(compte.id);

    await expect(monde.casDUsage.identifier.executer({ session: jeton })).resolves.toEqual(ANONYME);
  });

  it("repousse l'expiration d'une session active (expiration glissante)", async () => {
    await monde.compte();
    const { jeton, session } = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });
    monde.horloge.avancer(INTERVALLE_PROLONGATION_MS + 1);

    const identite = await monde.casDUsage.identifier.executer({ session: jeton });

    const attendue = monde.horloge.maintenant().getTime() + DUREE_SESSION_MS;
    expect(identite.compte?.sessionExpireLe.getTime()).toBe(attendue);
    expect(identite.compte?.sessionProlongee).toBe(true);
    expect(monde.depots.sessions.lignes.get(session.id)?.expireLe.getTime()).toBe(attendue);
  });

  it("reconnaît un invité par son jeton d'appareil", async () => {
    const { invite, jeton } = await monde.casDUsage.creerInvite.executer(
      { jetonPartage: monde.partage() },
      ANONYME,
    );

    const identite = await monde.casDUsage.identifier.executer({ invite: jeton ?? "" });

    expect(identite).toEqual({ compte: null, invite: { id: invite.id } });
  });
});

describe("fermer la session (ligne 5)", () => {
  it("supprime la session courante", async () => {
    await monde.compte();
    const { jeton } = await monde.casDUsage.ouvrirSession.executer({
      email: "nayan@example.com",
      motDePasse: MOT_DE_PASSE_TEST,
    });
    const identite = await monde.casDUsage.identifier.executer({ session: jeton });

    await monde.casDUsage.fermerSession.executer(identite);

    expect(monde.depots.sessions.lignes.size).toBe(0);
    await expect(monde.casDUsage.identifier.executer({ session: jeton })).resolves.toEqual(ANONYME);
  });

  it("refuse un anonyme", async () => {
    await expect(monde.casDUsage.fermerSession.executer(ANONYME)).rejects.toThrow(NonAuthentifie);
  });
});

describe("liens de connexion (lignes 3 et 4)", () => {
  it("envoie un lien vers l'application web pour une adresse connue", async () => {
    await monde.compte();

    await monde.casDUsage.demanderLienConnexion.executer({ email: "NAYAN@example.com" });

    const [message] = monde.messagerie.liensConnexion;
    expect(message?.url).toMatch(/^https:\/\/web\.test\/connexion\/lien\//u);
    expect(message?.expireLe.getTime()).toBe(
      monde.horloge.maintenant().getTime() + DUREE_LIEN_CONNEXION_MS,
    );
  });

  it("ne fait rien, sans erreur, pour une adresse inconnue", async () => {
    await expect(
      monde.casDUsage.demanderLienConnexion.executer({ email: "inconnu@example.com" }),
    ).resolves.toBeUndefined();
    expect(monde.messagerie.liensConnexion).toHaveLength(0);
  });

  it("R18 — échange le lien contre une session", async () => {
    const compte = await monde.compte();
    await monde.casDUsage.demanderLienConnexion.executer({ email: "nayan@example.com" });

    const ouverte = await monde.casDUsage.utiliserLienConnexion.executer({
      jeton: monde.messagerie.dernierJeton(),
    });

    expect(ouverte.compte.id).toBe(compte.id);
  });

  it("R18 — un lien ne sert qu'une fois", async () => {
    await monde.compte();
    await monde.casDUsage.demanderLienConnexion.executer({ email: "nayan@example.com" });
    const jeton = monde.messagerie.dernierJeton();
    await monde.casDUsage.utiliserLienConnexion.executer({ jeton });

    await expect(monde.casDUsage.utiliserLienConnexion.executer({ jeton })).rejects.toThrow(
      LienExpire,
    );
  });

  it("R18 — un lien ne vit que 15 minutes", async () => {
    await monde.compte();
    await monde.casDUsage.demanderLienConnexion.executer({ email: "nayan@example.com" });
    monde.horloge.avancer(DUREE_LIEN_CONNEXION_MS);

    await expect(
      monde.casDUsage.utiliserLienConnexion.executer({ jeton: monde.messagerie.dernierJeton() }),
    ).rejects.toThrow(LienExpire);
  });

  it("R18 — de deux requêtes simultanées, une seule ouvre une session", async () => {
    await monde.compte();
    await monde.casDUsage.demanderLienConnexion.executer({ email: "nayan@example.com" });
    const jeton = monde.messagerie.dernierJeton();

    const resultats = await Promise.allSettled([
      monde.casDUsage.utiliserLienConnexion.executer({ jeton }),
      monde.casDUsage.utiliserLienConnexion.executer({ jeton }),
    ]);

    expect(resultats.map((resultat) => resultat.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("répond introuvable pour un jeton inconnu", async () => {
    await expect(
      monde.casDUsage.utiliserLienConnexion.executer({ jeton: "inconnu" }),
    ).rejects.toThrow(RessourceIntrouvable);
  });

  it("répond introuvable si le compte a disparu", async () => {
    const compte = await monde.compte();
    await monde.casDUsage.demanderLienConnexion.executer({ email: "nayan@example.com" });
    monde.depots.comptes.lignes.delete(compte.id);

    await expect(
      monde.casDUsage.utiliserLienConnexion.executer({ jeton: monde.messagerie.dernierJeton() }),
    ).rejects.toThrow(RessourceIntrouvable);
  });
});
