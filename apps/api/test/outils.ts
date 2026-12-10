import { MOT_DE_PASSE_TEST, Monde } from "@avant-premiere/core/fakes";
import { Ajv2020 } from "ajv/dist/2020.js";
import formatsAjv from "ajv-formats";
import { expect } from "vitest";

import { construireApplication } from "../src/application.js";
import { chargerContrat, dereferencer, lireDocument } from "../src/contrat/contrat.js";

import type { LimitesDebit } from "../src/application.js";
import type { Sondes } from "../src/cas-d-usage.js";
import type { Document } from "../src/contrat/contrat.js";
import type { IdOperation } from "../src/contrat/types.js";
import type { Compte, Email } from "@avant-premiere/core";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";

export const ORIGINE_WEB = "http://localhost:5173";
const DOCUMENT: Document = lireDocument();
const CONTRAT = chargerContrat(DOCUMENT);

const ajv = new Ajv2020({ allErrors: true, strict: false });
formatsAjv.default(ajv);
ajv.addFormat("int32", true);
ajv.addFormat("int64", true);

/** Limites hautes : les tests ne butent pas dessus, sauf ceux qui les visent. */
const LIMITES_LARGES: LimitesDebit = {
  globale: { max: 10_000, fenetreMs: 60_000 },
  renforcees: {},
};

export interface Api {
  readonly monde: Monde;
  readonly application: FastifyInstance;
  readonly sondes: { base: boolean; stockage: boolean; taches: boolean };
}

export async function creerApi(limites: LimitesDebit = LIMITES_LARGES): Promise<Api> {
  const monde = new Monde();
  const etat = { base: true, stockage: true, taches: true };
  const sondes: Sondes = {
    base: () => Promise.resolve(etat.base),
    stockage: () => Promise.resolve(etat.stockage),
    taches: () => Promise.resolve(etat.taches),
  };
  const application = await construireApplication({
    casDUsage: monde.casDUsage,
    sondes,
    contrat: CONTRAT,
    originesAutorisees: [ORIGINE_WEB],
    limites,
  });
  return { monde, application, sondes: etat };
}

interface ReponseContrat {
  readonly content?: Record<string, { readonly schema: object }>;
}

/**
 * Vérifie qu'une réponse respecte le contrat : statut déclaré pour cette
 * opération, type de contenu et corps conformes au schéma.
 */
export function verifierContrat(operationId: IdOperation, reponse: LightMyRequestResponse): void {
  const operation = CONTRAT.get(operationId);
  if (operation === undefined) throw new Error(`Opération inconnue : ${operationId}`);
  const chemin = operation.chemin.replaceAll(/:([^/]+)/gu, "{$1}");
  const declaree = dereferencer(DOCUMENT, DOCUMENT.paths[chemin]?.[operation.methode]) as {
    responses: Record<string, ReponseContrat>;
  };
  const attendue = declaree.responses[String(reponse.statusCode)];
  expect(
    attendue,
    `statut ${String(reponse.statusCode)} absent du contrat de ${operationId}`,
  ).toBeDefined();
  const contenu = attendue?.content;
  if (contenu === undefined) {
    expect(reponse.body).toBe("");
    return;
  }
  const [typeAttendu, { schema }] = Object.entries(contenu)[0] ?? ["", { schema: {} }];
  expect(reponse.headers["content-type"]).toContain(typeAttendu);
  const valider = ajv.compile(schema);
  const valide = valider(reponse.json());
  expect(valider.errors ?? [], `corps non conforme au contrat de ${operationId}`).toEqual([]);
  expect(valide).toBe(true);
}

/** Le cookie posé par une réponse, en clair. */
export function cookie(reponse: LightMyRequestResponse, nom: string): string | undefined {
  return reponse.cookies.find((candidat) => candidat.name === nom)?.value;
}

/** L'en-tête Set-Cookie brut d'un cookie, pour en vérifier les attributs. */
export function enteteCookie(reponse: LightMyRequestResponse, nom: string): string {
  const entetes = reponse.headers["set-cookie"];
  const liste = Array.isArray(entetes) ? entetes : [entetes ?? ""];
  return liste.find((entete) => entete.startsWith(`${nom}=`)) ?? "";
}

export function problemeDe(reponse: LightMyRequestResponse): { type: string; status: number } {
  return reponse.json();
}

export const TYPE = (slug: string): string =>
  `https://api.avant-premiere.example/problemes/${slug}`;

/** Un artiste inscrit (avec son profil) et le cookie de sa session ouverte. */
export async function connecterArtiste(
  api: Api,
  email = "nayan@example.com",
): Promise<{ compte: Compte; session: string }> {
  const compte = await api.monde.artiste({ email: email as Email });
  const reponse = await api.application.inject({
    method: "POST",
    url: "/v1/sessions",
    payload: { email, motDePasse: MOT_DE_PASSE_TEST },
  });
  return { compte, session: cookie(reponse, "session") ?? "" };
}
