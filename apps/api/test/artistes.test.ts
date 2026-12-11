import { octetsPng } from "@avant-premiere/core/fakes";
import { beforeEach, describe, expect, it } from "vitest";

import {
  connecterArtiste,
  creerApi,
  ORIGINE_WEB,
  problemeDe,
  TYPE,
  verifierContrat,
} from "./outils.js";

import type { Api } from "./outils.js";
import type { Compte } from "@avant-premiere/core";

let api: Api;
let session: string;
let artiste: Compte;
let slug: string;

beforeEach(async () => {
  api = await creerApi();
  ({ session, compte: artiste } = await connecterArtiste(api));
  slug = (await api.monde.depots.artistes.trouverParCompte(artiste.id))?.slug ?? "";
});

function requete(
  method: "GET" | "PATCH" | "PUT",
  url: string,
  options: { payload?: object | Buffer; type?: string; cookie?: string | null } = {},
) {
  const cookie = options.cookie === undefined ? session : options.cookie;
  return api.application.inject({
    method,
    url,
    headers: {
      origin: ORIGINE_WEB,
      ...(options.type === undefined ? {} : { "content-type": options.type }),
    },
    ...(cookie === null ? {} : { cookies: { session: cookie } }),
    ...(options.payload === undefined ? {} : { payload: options.payload }),
  });
}

describe("GET /v1/artistes/{slug} et ses listes (lignes 23 à 25)", () => {
  it("200 sans session : profil, sons publiés et projets publics", async () => {
    await api.monde.son(artiste, { titre: "Brume", visibilite: "publique" });
    await api.monde.son(artiste, { titre: "Secret" });

    const page = await requete("GET", `/v1/artistes/${slug}`, { cookie: null });
    expect(page.statusCode).toBe(200);
    expect(page.json()).toMatchObject({ slug, genres: [], liens: [], prochaineSortie: null });
    verifierContrat("lireArtiste", page);

    const sons = await requete("GET", `/v1/artistes/${slug}/sons?tri=publieLe`, { cookie: null });
    expect(sons.json()).toMatchObject({ elements: [{ titre: "Brume" }], pagination: { total: 1 } });
    verifierContrat("listerSonsArtiste", sons);

    const projets = await requete("GET", `/v1/artistes/${slug}/projets?a_venir=true`, {
      cookie: null,
    });
    expect(projets.json()).toMatchObject({ elements: [], pagination: { total: 0 } });
    verifierContrat("listerProjetsArtiste", projets);
  });

  it("vue d'un invité avec ?jeton= : le lien rappelé, la réponse jamais en cache (M7g)", async () => {
    const { son } = await api.monde.son(artiste, { titre: "Minuit", visibilite: "publique" });
    const { jeton } = await api.monde.casDUsage.creerPartage.executer(api.monde.connecte(artiste), {
      cible: { type: "son", id: son.id },
    });
    const page = await requete("GET", `/v1/artistes/${slug}?jeton=${jeton}`, { cookie: null });
    expect(page.statusCode).toBe(200);
    expect(page.headers["cache-control"]).toBe("private, no-store");
    expect(page.json()).toMatchObject({ partageAvecToi: { cible: "son", titre: "Minuit" } });
    verifierContrat("lireArtiste", page);

    const sons = await requete("GET", `/v1/artistes/${slug}/sons`, { cookie: null });
    expect(
      sons.json<{ elements: { ecouteUrl: string | null }[] }>().elements[0]?.ecouteUrl,
    ).toMatch(/^https?:\/\//u);
    verifierContrat("listerSonsArtiste", sons);
  });

  it("422 filtre-invalide : le détail ne recopie pas un nom de paramètre brut (M7)", async () => {
    const reponse = await requete("GET", `/v1/artistes/${slug}/sons?%01x=1`, { cookie: null });
    expect(reponse.statusCode).toBe(422);
    expect(reponse.json<{ detail: string }>().detail).toBe("Paramètre refusé : %01x.");
    verifierContrat("listerSonsArtiste", reponse);
  });

  it("404 pour une adresse inconnue", async () => {
    const reponse = await requete("GET", "/v1/artistes/personne", { cookie: null });
    expect(reponse.statusCode).toBe(404);
    verifierContrat("lireArtiste", reponse);
  });
});

describe("PATCH /v1/artistes/moi (ligne 26)", () => {
  it("200 : le profil modifié ; le compte donne la nouvelle adresse", async () => {
    const reponse = await requete("PATCH", "/v1/artistes/moi", {
      payload: {
        slug: "nayan-officiel",
        ville: "Toulouse",
        genres: ["rap", "pop"],
        bio: "Voix, prods, nuits blanches.",
        liens: [{ libelle: "Instagram", url: "https://instagram.com/nayan" }],
      },
    });
    expect(reponse.statusCode).toBe(200);
    expect(reponse.json()).toMatchObject({ slug: "nayan-officiel", ville: "Toulouse" });
    verifierContrat("modifierMonProfil", reponse);

    const compte = await requete("GET", "/v1/comptes/moi");
    expect(compte.json()).toMatchObject({ artiste: { slug: "nayan-officiel" } });
    verifierContrat("lireMonCompte", compte);
  });

  it("409 adresse-deja-prise et 422 valeurs-invalides", async () => {
    const chloe = await connecterArtiste(api, "chloe@example.com");
    const sienne = (await api.monde.depots.artistes.trouverParCompte(chloe.compte.id))?.slug;
    const prise = await requete("PATCH", "/v1/artistes/moi", { payload: { slug: sienne } });
    expect(prise.statusCode).toBe(409);
    expect(problemeDe(prise).type).toBe(TYPE("adresse-deja-prise"));
    verifierContrat("modifierMonProfil", prise);

    const doublon = await requete("PATCH", "/v1/artistes/moi", {
      payload: { genres: ["rap", "Rap"] },
    });
    expect(doublon.statusCode).toBe(422);
    verifierContrat("modifierMonProfil", doublon);
  });

  it("401 sans session", async () => {
    const reponse = await requete("PATCH", "/v1/artistes/moi", {
      cookie: null,
      payload: { ville: "Lyon" },
    });
    expect(reponse.statusCode).toBe(401);
    verifierContrat("modifierMonProfil", reponse);
  });
});

describe("PUT /v1/artistes/moi/photo et /banniere (lignes 27 et 28)", () => {
  it("200 : l'image est servie en URL signée", async () => {
    for (const [chemin, champ, operation] of [
      ["photo", "photoUrl", "remplacerPhoto"],
      ["banniere", "banniereUrl", "remplacerBanniere"],
    ] as const) {
      const reponse = await requete("PUT", `/v1/artistes/moi/${chemin}`, {
        type: "image/png",
        payload: Buffer.from(octetsPng()),
      });
      expect(reponse.statusCode).toBe(200);
      expect(reponse.json<Record<string, string>>()[champ]).toContain(chemin);
      verifierContrat(operation, reponse);
    }
  });

  it("415 format-image-non-supporte : un faux PNG", async () => {
    const reponse = await requete("PUT", "/v1/artistes/moi/photo", {
      type: "image/png",
      payload: Buffer.alloc(32),
    });
    expect(reponse.statusCode).toBe(415);
    verifierContrat("remplacerPhoto", reponse);
  });
});
