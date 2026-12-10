import { createTransport } from "nodemailer";
import { describe, expect, it, vi } from "vitest";

import { adressesWeb } from "./adresses-web.js";
import { HacheurArgon2, PARAMETRES_ARGON2 } from "./hacheur-argon2.js";
import { HorlogeSysteme } from "./horloge.js";
import { IdentifiantsTypeId } from "./identifiants.js";
import { JetonsCrypto } from "./jetons.js";
import { MessagerieSmtp, redigerLienConnexion } from "./messagerie-smtp.js";

import type { MotDePasse } from "@avant-premiere/core";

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

    expect(envoi).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Avant-première <bonjour@avant-premiere.example>",
        to: "lea@example.com",
      }),
    );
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
  });

  it("donne l'heure du système", () => {
    const avant = Date.now();
    expect(new HorlogeSysteme().maintenant().getTime()).toBeGreaterThanOrEqual(avant);
  });
});
