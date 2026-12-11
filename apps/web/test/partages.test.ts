import { fireEvent, screen, waitFor, within } from "@testing-library/vue";
import { describe, expect, it } from "vitest";

import { COMPTE, monterApplication } from "./outils";

import type { ApiSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

type PartageResume = components["schemas"]["PartageResume"];

const ID_SON = "so_01m9fhpmnxen99ac0d589mj9z0";
const ID_VERSION = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const JETON = "Xk9fQ2vR7tLm4NaB8cWz3Q";
const ID_SONDAGE = "sd_01m9fhpmnxen99ac0qmjxvr9f1";

const SON = {
  id: ID_SON,
  artiste: { id: COMPTE.id, slug: "lea-nova", nomScene: "Léa Nova" },
  titre: "Nuit blanche",
  dureeMs: 192_000,
  visibilite: "privee",
  slug: null,
  statut: "pret",
  tags: [],
  artistes: [],
  commentairesAutorises: true,
  votesAutorises: true,
  telechargementAutorise: false,
  pochetteUrl: null,
  versionPrincipaleId: ID_VERSION,
  versions: [{ id: ID_VERSION, libelle: "Version principale", dureeMs: 192_000 }],
  creeLe: "2026-12-10T08:00:00Z",
};

function resume(statut: PartageResume["statut"]): PartageResume {
  return { jeton: JETON, cible: { type: "son", id: ID_SON }, statut, ecoutesUtilisees: 3 };
}

function api(partages: () => PartageResume[], surcharges: ApiSimulee = {}): ApiSimulee {
  return {
    "GET /comptes/moi": () => ({ statut: 200, corps: COMPTE }),
    [`GET /sons/${ID_SON}`]: () => ({ statut: 200, corps: SON }),
    [`GET /sons/${ID_SON}/versions`]: () => ({ statut: 200, corps: { elements: [] } }),
    "GET /sondages": () => ({
      statut: 200,
      corps: {
        elements: [
          { id: ID_SONDAGE, question: "Quel mix préfères-tu ?", statut: "ouvert", votants: 0 },
        ],
        pagination: { page: 1, limit: 50, total: 1 },
      },
    }),
    "GET /partages": () => ({
      statut: 200,
      corps: { elements: partages(), pagination: { page: 1, limit: 50, total: 1 } },
    }),
    ...surcharges,
  };
}

async function ouvrirPartages(): Promise<void> {
  await fireEvent.mouseDown(await screen.findByRole("tab", { name: /Partages/u }), { button: 0 });
  await screen.findByRole("heading", { name: "Créer un lien" });
}

describe("Écran 4 : partager un son par lien privé", () => {
  it("crée un lien avec les réglages choisis et le montre, prêt à copier", async () => {
    const corps: Record<string, unknown>[] = [];
    let liste: PartageResume[] = [];
    await monterApplication(
      `/sons/${ID_SON}`,
      api(() => liste, {
        "POST /partages": async (requete) => {
          corps.push((await requete.json()) as Record<string, unknown>);
          liste = [resume("actif")];
          return {
            statut: 201,
            corps: {
              jeton: JETON,
              url: `http://localhost/p/${JETON}`,
              cible: { type: "son", id: ID_SON },
              sondageId: null,
              expireLe: null,
              ecoutesMax: null,
              ecoutesUtilisees: 0,
              commentairesAutorises: false,
              anonymatAutorise: true,
              aveugle: true,
              statut: "actif",
            },
          };
        },
      }),
    );
    await ouvrirPartages();
    expect(await screen.findByText("Aucun lien pour l’instant.")).toBeDefined();

    await fireEvent.click(screen.getByRole("radio", { name: "Jamais" }));
    await fireEvent.click(screen.getByRole("checkbox", { name: "Écoutes illimitées" }));
    await fireEvent.click(screen.getByRole("switch", { name: "Commentaires autorisés" }));
    const sondage = screen.getByRole("combobox", { name: "Sondage joint" });
    await within(sondage).findByRole("option", { name: "Quel mix préfères-tu ?" });
    await fireEvent.update(sondage, ID_SONDAGE);
    await fireEvent.click(screen.getByRole("button", { name: "Créer le lien" }));

    await screen.findByText("Ton lien est prêt");
    expect(corps).toEqual([
      {
        cible: { type: "son", id: ID_SON },
        expireLe: null,
        ecoutesMax: null,
        commentairesAutorises: false,
        anonymatAutorise: true,
        aveugle: true,
        sondageId: ID_SONDAGE,
      },
    ]);
    expect(await screen.findByText("Actif")).toBeDefined();
  });

  it("désactive un lien actif", async () => {
    let revoque = false;
    await monterApplication(
      `/sons/${ID_SON}`,
      api(() => [resume(revoque ? "revoque" : "actif")], {
        [`POST /partages/${JETON}/revocation`]: () => {
          revoque = true;
          return { statut: 200, corps: { ...resume("revoque"), url: "", sondageId: null } };
        },
      }),
    );
    await ouvrirPartages();

    await fireEvent.click(
      await screen.findByRole("button", { name: "Désactiver le lien de partage 1" }),
    );

    await waitFor(() => {
      expect(revoque).toBe(true);
    });
    expect(await screen.findByText("Désactivé")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Désactiver le lien de partage 1" })).toBeNull();
  });

  it("supprime un lien désactivé après confirmation, sans toucher aux liens actifs", async () => {
    let supprime = false;
    await monterApplication(
      `/sons/${ID_SON}`,
      api(() => (supprime ? [] : [resume("revoque")]), {
        [`DELETE /partages/${JETON}`]: () => {
          supprime = true;
          return { statut: 204 };
        },
      }),
    );
    await ouvrirPartages();

    await fireEvent.click(
      await screen.findByRole("button", { name: "Supprimer le lien de partage 1" }),
    );
    const confirmation = screen.getByRole("group", { name: "Supprimer le lien de partage 1 ?" });
    expect(within(confirmation).getByText(/ses écoutes restent/u)).toBeDefined();
    await fireEvent.click(within(confirmation).getByRole("button", { name: "Annuler" }));
    expect(supprime).toBe(false);

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer le lien de partage 1" }));
    await fireEvent.click(screen.getByRole("button", { name: "Confirmer la suppression" }));

    await waitFor(() => {
      expect(supprime).toBe(true);
    });
    expect(await screen.findByText("Aucun lien pour l’instant.")).toBeDefined();
  });
});
