import { beforeEach, describe, expect, it } from "vitest";

import { Monde } from "../../../test/fakes/index.js";
import { EmailDejaUtilise, NonAuthentifie, ValeursInvalides } from "../../domain/erreurs.js";
import { ANONYME } from "../identite.js";

import type { Identite } from "../identite.js";

describe("créer un compte (ligne 1)", () => {
  let monde: Monde;
  beforeEach(() => {
    monde = new Monde();
  });

  it("crée un artiste avec un mot de passe haché, jamais en clair", async () => {
    const { compte, lienEnvoye } = await monde.casDUsage.creerCompte.executer(
      {
        email: "Nayan@Example.com",
        prenom: "Nayan",
        role: "artiste",
        motDePasse: "une phrase de passe solide",
      },
      ANONYME,
    );

    expect(compte).toMatchObject({
      email: "nayan@example.com",
      prenom: "Nayan",
      role: "artiste",
      langue: "fr",
    });
    expect(compte.motDePasseHache).toBe("hache(une phrase de passe solide)");
    expect(lienEnvoye).toBe(false);
    expect(monde.messagerie.liensConnexion).toHaveLength(0);
  });

  it("crée le profil public d'un artiste, à une adresse libre", async () => {
    await monde.artiste({ email: "autre@example.com" as never, prenom: "Chloé" as never });
    const { compte } = await monde.casDUsage.creerCompte.executer(
      {
        email: "chloe@example.com",
        prenom: "Chloé",
        role: "artiste",
        motDePasse: "une phrase de passe solide",
      },
      ANONYME,
    );

    const profil = monde.depots.artistes.lignes.get(compte.id);
    expect(profil?.nomScene).toBe("Chloé");
    expect(profil?.slug).toMatch(/^chloe-[0-9a-z]{4}$/u);
  });

  it("ne crée pas de profil public pour un auditeur", async () => {
    await monde.casDUsage.creerCompte.executer(
      { email: "lea@example.com", prenom: "Léa", role: "auditeur" },
      ANONYME,
    );
    expect(monde.depots.artistes.lignes.size).toBe(0);
  });

  it("crée un auditeur sans mot de passe et lui envoie un lien de connexion", async () => {
    const { compte, lienEnvoye } = await monde.casDUsage.creerCompte.executer(
      { email: "lea@example.com", prenom: "Léa", role: "auditeur" },
      ANONYME,
    );

    expect(compte.motDePasseHache).toBeNull();
    expect(lienEnvoye).toBe(true);
    expect(monde.messagerie.liensConnexion).toEqual([
      expect.objectContaining({ destinataire: "lea@example.com", prenom: "Léa" }),
    ]);
  });

  it("refuse une adresse déjà utilisée, quelle que soit sa casse", async () => {
    await monde.compte({});
    await expect(
      monde.casDUsage.creerCompte.executer(
        {
          email: "NAYAN@example.com",
          prenom: "Autre",
          role: "artiste",
          motDePasse: "une phrase de passe solide",
        },
        ANONYME,
      ),
    ).rejects.toThrow(EmailDejaUtilise);
  });

  it("refuse un mot de passe trop court", async () => {
    await expect(
      monde.casDUsage.creerCompte.executer(
        { email: "a@example.com", prenom: "A", role: "artiste", motDePasse: "court" },
        ANONYME,
      ),
    ).rejects.toThrow(ValeursInvalides);
  });

  it("rattache l'invité du cookie au nouveau compte (« Garde tes sons »)", async () => {
    const jeton = monde.partage();
    const { invite } = await monde.casDUsage.creerInvite.executer({ jetonPartage: jeton }, ANONYME);
    const identite: Identite = { compte: null, invite: { id: invite.id } };

    const { compte } = await monde.casDUsage.creerCompte.executer(
      { email: "lea@example.com", prenom: "Léa", role: "auditeur", jetonInvite: invite.id },
      identite,
    );

    expect(monde.depots.invites.lignes.get(invite.id)?.compteId).toBe(compte.id);
  });

  it("ignore un jetonInvite qui n'est pas celui du cookie présenté", async () => {
    const jeton = monde.partage();
    const { invite } = await monde.casDUsage.creerInvite.executer({ jetonPartage: jeton }, ANONYME);

    await monde.casDUsage.creerCompte.executer(
      { email: "lea@example.com", prenom: "Léa", role: "auditeur", jetonInvite: invite.id },
      ANONYME,
    );

    expect(monde.depots.invites.lignes.get(invite.id)?.compteId).toBeNull();
  });

  it("ne rattache pas un invité déjà rattaché à un autre compte", async () => {
    const jeton = monde.partage();
    const { invite } = await monde.casDUsage.creerInvite.executer({ jetonPartage: jeton }, ANONYME);
    const identite: Identite = { compte: null, invite: { id: invite.id } };
    const premier = await monde.casDUsage.creerCompte.executer(
      { email: "lea@example.com", prenom: "Léa", role: "auditeur", jetonInvite: invite.id },
      identite,
    );

    await monde.casDUsage.creerCompte.executer(
      { email: "autre@example.com", prenom: "Autre", role: "auditeur", jetonInvite: invite.id },
      identite,
    );

    expect(monde.depots.invites.lignes.get(invite.id)?.compteId).toBe(premier.compte.id);
  });
});

describe("lire et modifier mon compte (lignes 6 et 7)", () => {
  it("lit le compte de la session", async () => {
    const monde = new Monde();
    const compte = await monde.compte();
    const identite = await connecter(monde);

    await expect(monde.casDUsage.lireMonCompte.executer(identite)).resolves.toEqual({
      ...compte,
      artiste: null,
    });
  });

  it("donne à l'artiste l'adresse de sa page (écart M6d)", async () => {
    const monde = new Monde();
    const artiste = await monde.artiste();
    const lu = await monde.casDUsage.lireMonCompte.executer(monde.connecte(artiste));
    expect(lu.artiste).toEqual({ slug: expect.any(String) as string, nomScene: artiste.prenom });
  });

  it("refuse un anonyme", async () => {
    const monde = new Monde();
    await expect(monde.casDUsage.lireMonCompte.executer(ANONYME)).rejects.toThrow(NonAuthentifie);
    await expect(
      monde.casDUsage.modifierMonCompte.executer(ANONYME, { langue: "en" }),
    ).rejects.toThrow(NonAuthentifie);
  });

  it("refuse une session dont le compte a disparu", async () => {
    const monde = new Monde();
    const compte = await monde.compte();
    const identite = await connecter(monde);
    monde.depots.comptes.lignes.delete(compte.id);

    await expect(monde.casDUsage.lireMonCompte.executer(identite)).rejects.toThrow(NonAuthentifie);
    await expect(
      monde.casDUsage.modifierMonCompte.executer(identite, { langue: "en" }),
    ).rejects.toThrow(NonAuthentifie);
  });

  it("modifie le prénom et la langue, et l'enregistre", async () => {
    const monde = new Monde();
    const compte = await monde.compte();
    const identite = await connecter(monde);

    const modifie = await monde.casDUsage.modifierMonCompte.executer(identite, {
      prenom: " Nay ",
      langue: "en",
    });

    expect(modifie).toMatchObject({ prenom: "Nay", langue: "en" });
    expect(monde.depots.comptes.lignes.get(compte.id)).toEqual(modifie);
  });

  it("garde les champs absents de la demande", async () => {
    const monde = new Monde();
    await monde.compte();
    const identite = await connecter(monde);

    const modifie = await monde.casDUsage.modifierMonCompte.executer(identite, {});

    expect(modifie).toMatchObject({ prenom: "Nayan", langue: "fr" });
  });
});

async function connecter(monde: Monde): Promise<Identite> {
  const { jeton } = await monde.casDUsage.ouvrirSession.executer({
    email: "nayan@example.com",
    motDePasse: "une phrase de passe solide",
  });
  return monde.casDUsage.identifier.executer({ session: jeton });
}
