import { createTransport } from "nodemailer";
import { describe, expect, it, vi } from "vitest";

import { adressesWeb } from "./adresses-web.js";
import { ChiffreurAesGcm } from "./chiffreur-jetons.js";
import { HacheurArgon2, PARAMETRES_ARGON2 } from "./hacheur-argon2.js";
import { HorlogeSysteme } from "./horloge.js";
import { IdentifiantsTypeId } from "./identifiants.js";
import { JetonsCrypto } from "./jetons.js";
import {
  MessagerieSmtp,
  redigerConfirmationEmail,
  redigerExportPret,
  redigerLienConnexion,
} from "./messagerie-smtp.js";

import type { MotDePasse } from "@avant-premiere/core";

describe("chiffrement des jetons de partage", () => {
  const cle = Buffer.alloc(32, 7).toString("base64");
  const chiffreur = new ChiffreurAesGcm(cle);

  it("retrouve le jeton, sans jamais le laisser lisible dans la copie", () => {
    const copie = chiffreur.chiffrer("Xk9fQ2vR7tLm4NaB8cWz3Q");
    expect(copie).not.toContain("Xk9fQ2vR7tLm4NaB8cWz3Q");
    expect(copie.startsWith("v1.")).toBe(true);
    expect(chiffreur.dechiffrer(copie)).toBe("Xk9fQ2vR7tLm4NaB8cWz3Q");
  });

  it("tire un nonce neuf à chaque chiffrement", () => {
    expect(chiffreur.chiffrer("a")).not.toBe(chiffreur.chiffrer("a"));
  });

  it("refuse une copie modifiée, ou chiffrée avec une autre clé", () => {
    const copie = chiffreur.chiffrer("jeton");
    const [version, nonce, etiquette, chiffre] = copie.split(".");
    const premier = chiffre?.startsWith("A") === true ? "B" : "A";
    const altere = [version, nonce, etiquette, `${premier}${chiffre?.slice(1) ?? ""}`].join(".");
    expect(() => chiffreur.dechiffrer(altere)).toThrow();
    expect(() =>
      new ChiffreurAesGcm(Buffer.alloc(32, 8).toString("base64")).dechiffrer(copie),
    ).toThrow();
    expect(() => chiffreur.dechiffrer("n'importe quoi")).toThrow("illisible");
  });

  it("exige une clé de 32 octets", () => {
    expect(() => new ChiffreurAesGcm("Y291cnRl")).toThrow("32 octets");
  });
});

describe("jetons", () => {
  const jetons = new JetonsCrypto();

  it("tire 256 bits en base64url : 43 caractères, comme JetonLien dans le contrat", () => {
    expect(jetons.generer(32)).toMatch(/^[A-Za-z0-9_-]{43}$/u);
  });

  it("ne tire jamais deux fois le même jeton", () => {
    const tirages = new Set(Array.from({ length: 1000 }, () => jetons.generer(32)));
    expect(tirages.size).toBe(1000);
  });

  it("stocke une empreinte SHA-256 stable, différente du jeton", () => {
    expect(jetons.empreinte("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("identifiants", () => {
  it("génère des TypeID conformes aux motifs du contrat", () => {
    const ids = new IdentifiantsTypeId();
    expect(ids.generer("compte")).toMatch(/^u_[0-7][0-9a-hjkmnp-tv-z]{25}$/u);
    expect(ids.generer("invite")).toMatch(/^i_[0-7][0-9a-hjkmnp-tv-z]{25}$/u);
    expect(ids.generer("session")).toMatch(/^se_[0-7][0-9a-hjkmnp-tv-z]{25}$/u);
  });
});

describe("hacheur argon2id", () => {
  // Paramètres allégés pour la vitesse des tests ; l'algorithme reste argon2id.
  const hacheur = new HacheurArgon2({ ...PARAMETRES_ARGON2, memoryCost: 1024, timeCost: 1 });

  it("produit une empreinte argon2id qui ne contient pas le mot de passe", async () => {
    const empreinte = await hacheur.hacher("une phrase de passe solide" as MotDePasse);
    expect(empreinte).toMatch(/^\$argon2id\$/u);
    expect(empreinte).not.toContain("une phrase");
  });

  it("vérifie le bon mot de passe et refuse les autres", async () => {
    const empreinte = await hacheur.hacher("une phrase de passe solide" as MotDePasse);
    await expect(hacheur.verifier("une phrase de passe solide", empreinte)).resolves.toBe(true);
    await expect(hacheur.verifier("une autre phrase", empreinte)).resolves.toBe(false);
  });

  it("refuse une empreinte illisible sans lever d'erreur", async () => {
    await expect(hacheur.verifier("x", "pas une empreinte")).resolves.toBe(false);
  });

  it("fait une vérification factice au même coût", async () => {
    await expect(hacheur.verifierFactice("x")).resolves.toBeUndefined();
    await expect(hacheur.verifierFactice("y")).resolves.toBeUndefined();
  });
});

describe("e-mail de connexion", () => {
  const message = {
    destinataire: "lea@example.com",
    prenom: "Léa <script>",
    url: "https://web.test/connexion/lien/abc",
    expireLe: new Date("2026-12-11T09:15:00.000Z"),
  };

  it("donne le lien et son heure d'expiration, à l'heure de Paris", () => {
    const { texte, sujet } = redigerLienConnexion(message);
    expect(sujet).toContain("connexion");
    expect(texte).toContain("https://web.test/connexion/lien/abc");
    expect(texte).toContain("10:15");
  });

  it("part de l'expéditeur configuré vers le destinataire", async () => {
    const transport = createTransport({ jsonTransport: true });
    const envoi = vi.spyOn(transport, "sendMail");
    const messagerie = new MessagerieSmtp(
      {
        hote: "localhost",
        port: 1025,
        expediteur: "Avant-première <bonjour@avant-premiere.example>",
      },
      transport,
    );

    await messagerie.envoyerLienConnexion(message);
    await messagerie.envoyerExportPret(message);
    await messagerie.envoyerConfirmationEmail({ ...message, destinataire: "neuve@example.com" });

    expect(envoi).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Avant-première <bonjour@avant-premiere.example>",
        to: "lea@example.com",
      }),
    );
    expect(envoi).toHaveBeenLastCalledWith(
      expect.objectContaining({
        to: "neuve@example.com",
        subject: "Confirme ta nouvelle adresse sur Avant-première",
      }),
    );
  });

  it("confirme une nouvelle adresse avec un lien de 15 minutes, prénom échappé", () => {
    const { texte, html } = redigerConfirmationEmail(message);
    expect(texte).toContain("https://web.test/connexion/lien/abc");
    expect(texte).toContain("10:15");
    expect(html).toContain("Léa &lt;script&gt;");
  });

  it("annonce l'archive prête avec sa date d'expiration", () => {
    const { sujet, texte, html } = redigerExportPret({
      ...message,
      url: "https://web.test/reglages?export=x_1",
      expireLe: new Date("2026-12-17T09:00:00Z"),
    });
    expect(sujet).toBe("Tes données Avant-première sont prêtes");
    expect(texte).toContain("17 décembre");
    expect(html).toContain("https://web.test/reglages?export=x_1");
  });

  it("échappe le prénom dans la version HTML", () => {
    expect(redigerLienConnexion(message).html).toContain("Léa &lt;script&gt;");
  });
});

describe("adresses web et horloge", () => {
  it("construit l'adresse du lien de connexion sans double barre", () => {
    expect(adressesWeb("http://localhost:5173/").lienConnexion("a-b_c")).toBe(
      "http://localhost:5173/connexion/lien/a-b_c",
    );
    expect(adressesWeb("http://localhost:5173").confirmationEmail("j")).toBe(
      "http://localhost:5173/confirmer-email/j",
    );
    expect(adressesWeb("http://localhost:5173").lienPartage("Xk9f")).toBe(
      "http://localhost:5173/p/Xk9f",
    );
    expect(adressesWeb("http://localhost:5173").exportDonnees("x_1")).toBe(
      "http://localhost:5173/reglages?export=x_1",
    );
  });

  it("donne l'heure du système", () => {
    const avant = Date.now();
    expect(new HorlogeSysteme().maintenant().getTime()).toBeGreaterThanOrEqual(avant);
  });
});
