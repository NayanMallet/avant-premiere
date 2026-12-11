import { describe, expect, it } from "vitest";

import { DELAI_REQUETE_MAX_MS } from "../src/application.js";
import { masquerUrl, pseudonymiserIp, SERIALISEURS } from "../src/journal.js";

import { creerApi } from "./outils.js";

describe("journaux sans donnée personnelle ni secret (RGPD, OWASP API2)", () => {
  it("pseudonymise les adresses IP : IPv4 sans dernier octet, IPv6 en /48", () => {
    expect(pseudonymiserIp("203.0.113.42")).toBe("203.0.113.0");
    expect(pseudonymiserIp("::ffff:198.51.100.7")).toBe("198.51.100.0");
    expect(pseudonymiserIp("2001:db8:85a3:8d3:1319:8a2e:370:7348")).toBe("2001:db8:85a3::/48");
    expect(pseudonymiserIp("2001:db8::1")).toBe("2001:db8::/48");
    expect(pseudonymiserIp(undefined)).toBeUndefined();
    expect(pseudonymiserIp("pas-une-adresse")).toBe("inconnue");
  });

  it("masque les jetons de partage, de connexion et de confirmation dans les URL", () => {
    expect(masquerUrl("/v1/partages/Xk9fQ2vR7tLm4NaB8cWz3Q")).toBe("/v1/partages/***");
    expect(masquerUrl("/v1/partages/Xk9fQ2vR/demandes?page=2")).toBe(
      "/v1/partages/***/demandes?page=2",
    );
    expect(masquerUrl("/v1/sessions/liens/abc")).toBe("/v1/sessions/liens/***");
    expect(masquerUrl("/v1/confirmations-email/abc")).toBe("/v1/confirmations-email/***");
    expect(masquerUrl("/v1/artistes/nayan?jeton=secret&x=1")).toBe(
      "/v1/artistes/nayan?jeton=***&x=1",
    );
    expect(masquerUrl("/v1/partages?statut=actif")).toBe("/v1/partages?statut=actif");
  });

  it("journalise une requête sans en-têtes, avec URL masquée et IP pseudonymisée", () => {
    const requete = SERIALISEURS.req({
      method: "GET",
      url: "/v1/partages/secret",
      ip: "203.0.113.42",
    });

    expect(requete).toEqual({ method: "GET", url: "/v1/partages/***", ip: "203.0.113.0" });
  });

  it("retire d'une erreur SQL les valeurs de la requête (e-mails, titres)", () => {
    const erreur = new Error(
      'Failed query: insert into "comptes" values ($1)\nparams: lea@example.com,Léa',
    );

    const serialisee = SERIALISEURS.err(erreur);

    expect(serialisee.message).toBe(
      'Failed query: insert into "comptes" values ($1)\nparams: [masqués]',
    );
    expect(serialisee.stack).not.toContain("lea@example.com");
  });
});

describe("délais (OWASP API4)", () => {
  it("borne le temps de réception d'une requête", async () => {
    const { application } = await creerApi();

    expect(application.server.requestTimeout).toBe(DELAI_REQUETE_MAX_MS);
  });
});
