import { fireEvent, screen, waitFor } from "@testing-library/vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FileSegments } from "@/features/ecoute/segments";
import { SuiviPassages } from "@/features/ecoute/suivi";
import { ProblemeApi } from "@/shared/api/probleme";
import { formaterPosition, lirePosition, positionParlee } from "@/shared/lib/temps";

import { monterApplication, probleme } from "./outils";

import type { ApiSimulee, ReponseSimulee } from "./outils";
import type { components } from "@avant-premiere/contract";

const JETON = "Xk9fQ2vR7tLm4NaB8cWz3Q";
const ID_SON = "so_01m9fhpmnxen99ac0d589mj9z0";
const MIX1 = "v_01m9fhpmnxen99ac0qmjxvr9d6";
const MIX2 = "v_01m9fhpmnxen99ac0qmjxvr9d7";
const ID_ECOUTE = "e_01m9fhpmnxen99ac0qmjxvr9e1";

const PARTAGE = {
  artiste: { slug: "nayan", nomScene: "Nayan" },
  cible: {
    type: "son",
    id: ID_SON,
    titre: "Minuit sur la Garonne",
    dureeMs: 192_000,
    versions: [
      { id: MIX1, libelle: "Mix 1 · basse ronde" },
      { id: MIX2, libelle: "Mix 2 · voix en avant" },
    ],
  },
  expireLe: "2026-12-15T22:59:00Z",
  aveugle: true,
  anonymatAutorise: true,
  liens: { ecouter: { href: "/v1/ecoutes", methode: "POST" } },
};

function ecoute(versionId: string, positionMs = 0): components["schemas"]["Ecoute"] {
  return {
    id: ID_ECOUTE,
    sonId: ID_SON,
    versionId,
    positionMs,
    flux: { url: `https://stockage.test/${versionId}.m4a`, expireLe: "2026-12-10T10:05:00Z" },
    segmentSuivant: 1,
  };
}

const PAS_DE_SESSION = (): ReponseSimulee => probleme("non-authentifie", 401);

// jsdom ne lit pas de média : play et pause émettent seulement leurs événements.
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    this.dispatchEvent(new Event("play"));
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    this.dispatchEvent(new Event("pause"));
  });
});
afterEach(() => {
  vi.restoreAllMocks();
});

function lecteurAudio(): HTMLAudioElement {
  const audio = document.querySelector("audio");
  if (audio === null) throw new Error("Aucun lecteur audio.");
  return audio;
}

describe("Écran 1 : écouter un son partagé", () => {
  it("montre le son, son artiste et ses versions, sans rien compter à l'ouverture", async () => {
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => ({ statut: 200, corps: PARTAGE }),
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Minuit sur la Garonne" }),
    ).toBeDefined();
    expect(screen.getByText("Nayan")).toBeDefined();
    expect(screen.getByRole("combobox", { name: "Version" })).toHaveProperty("value", MIX1);
    expect(screen.getByRole("button", { name: "Écouter" })).toBeDefined();
    expect(screen.getByRole("slider", { name: "Position dans le son" })).toBeDefined();
    expect(document.title).toBe("Écoute · Avant-première");
  });

  it("ne signale pas une lecture interrompue par un changement de source", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(
      new DOMException("Interrompu par un nouveau chargement.", "AbortError"),
    );
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": () => ({ statut: 201, corps: ecoute(MIX1) }),
    });
    await fireEvent.click(await screen.findByRole("button", { name: "Écouter" }));

    await waitFor(() => {
      expect(lecteurAudio().src).toBe(`https://stockage.test/${MIX1}.m4a`);
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("avance et recule de 10 secondes, sans sortir du son", async () => {
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": () => ({ statut: 201, corps: ecoute(MIX1) }),
    });
    await fireEvent.click(await screen.findByRole("button", { name: "Écouter" }));
    await screen.findByRole("button", { name: "Pause" });

    await fireEvent.click(screen.getByRole("button", { name: "Avancer de 10 secondes" }));
    expect(lecteurAudio().currentTime).toBe(10);
    await fireEvent.click(screen.getByRole("button", { name: "Reculer de 10 secondes" }));
    await fireEvent.click(screen.getByRole("button", { name: "Reculer de 10 secondes" }));
    expect(lecteurAudio().currentTime).toBe(0);
  });

  it("devient invité au premier « Écouter », ouvre l'écoute et lit l'URL signée", async () => {
    const appels: string[] = [];
    let invite = false;
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": async (requete) => {
        appels.push(`ecoute ${JSON.stringify(await requete.json())}`);
        return invite ? { statut: 201, corps: ecoute(MIX1) } : PAS_DE_SESSION();
      },
      "POST /invites": () => {
        invite = true;
        appels.push("invite");
        return { statut: 201, corps: { id: "i_01", prenom: null, anonyme: null } };
      },
    });

    await fireEvent.click(await screen.findByRole("button", { name: "Écouter" }));

    expect(await screen.findByRole("button", { name: "Pause" })).toBeDefined();
    expect(lecteurAudio().src).toBe(`https://stockage.test/${MIX1}.m4a`);
    expect(appels).toEqual([
      `ecoute {"sonId":"${ID_SON}","versionId":"${MIX1}","jetonPartage":"${JETON}"}`,
      "invite",
      `ecoute {"sonId":"${ID_SON}","versionId":"${MIX1}","jetonPartage":"${JETON}"}`,
    ]);
  });

  it("change de version au même moment et envoie ce qui a été joué avec l'ancienne", async () => {
    const segments: unknown[] = [];
    const changements: unknown[] = [];
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": () => ({ statut: 201, corps: ecoute(MIX1) }),
      [`PUT /ecoutes/${ID_ECOUTE}/segments/1`]: async (requete) => {
        segments.push(await requete.json());
        return { statut: 201, corps: { ecouteId: ID_ECOUTE, numero: 1, recuLe: "2026-12-10" } };
      },
      [`PATCH /ecoutes/${ID_ECOUTE}`]: async (requete) => {
        changements.push(await requete.json());
        return { statut: 200, corps: ecoute(MIX2, 72_000) };
      },
    });
    await fireEvent.click(await screen.findByRole("button", { name: "Écouter" }));
    await screen.findByRole("button", { name: "Pause" });
    lecteurAudio().currentTime = 72;

    await fireEvent.update(screen.getByRole("combobox", { name: "Version" }), MIX2);

    await waitFor(() => {
      expect(lecteurAudio().src).toBe(`https://stockage.test/${MIX2}.m4a`);
    });
    expect(changements).toEqual([{ versionId: MIX2, positionMs: 72_000 }]);
    expect(segments).toEqual([
      { versionId: MIX1, passages: [{ debutMs: 0, finMs: 72_000 }], positionMs: 72_000 },
    ]);
    expect(await screen.findByRole("button", { name: "Pause" })).toBeDefined();
  });

  it("bascule vers l'écran 13 si le lien est désactivé en pleine écoute", async () => {
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => ({ statut: 200, corps: PARTAGE }),
      "POST /ecoutes": () => probleme("partage-revoque", 410),
    });
    await fireEvent.click(await screen.findByRole("button", { name: "Écouter" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Nayan a désactivé ce lien" }),
    ).toBeDefined();
  });
});

describe("Écran 13 : un lien qui ne mène plus au son", () => {
  function indisponible(slug: string): ApiSimulee {
    return {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => {
        const reponse = probleme(slug, 410);
        return {
          ...reponse,
          corps: { ...(reponse.corps as object), artiste: { nomScene: "Nayan" } },
        };
      },
    };
  }

  it.each([
    ["partage-expire", "Ce lien a expiré"],
    ["partage-revoque", "Nayan a désactivé ce lien"],
    ["ecoutes-max-atteint", "Toutes les écoutes ont été utilisées"],
  ])("%s : ne révèle que le nom de l'artiste", async (slug, titre) => {
    await monterApplication(`/p/${JETON}`, indisponible(slug));
    expect(await screen.findByRole("heading", { level: 1, name: titre })).toBeDefined();
    expect(screen.queryByText("Minuit sur la Garonne")).toBeNull();
  });

  it("envoie une demande de nouveau lien et affiche les erreurs par champ", async () => {
    const corps: unknown[] = [];
    let refus = true;
    await monterApplication(`/p/${JETON}`, {
      ...indisponible("partage-expire"),
      "POST /partages/Xk9fQ2vR7tLm4NaB8cWz3Q/demandes": async (requete) => {
        corps.push(await requete.json());
        if (refus) {
          refus = false;
          return probleme("valeurs-invalides", 422, [
            { pointer: "#/email", detail: "Adresse invalide, par exemple prenom@exemple.fr." },
          ]);
        }
        return { statut: 202 };
      },
    });

    await fireEvent.click(await screen.findByRole("button", { name: "Demander un nouveau lien" }));
    await fireEvent.update(screen.getByLabelText("Ton prénom"), " Hugo ");
    await fireEvent.update(screen.getByLabelText("Ton e-mail, pour recevoir le lien"), "hugo");
    await fireEvent.click(screen.getByRole("button", { name: "Envoyer la demande" }));
    expect(
      await screen.findByText("Adresse invalide, par exemple prenom@exemple.fr."),
    ).toBeDefined();

    await fireEvent.update(
      screen.getByLabelText("Ton e-mail, pour recevoir le lien"),
      "hugo@example.com",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Envoyer la demande" }));

    expect(await screen.findByRole("status")).toHaveProperty(
      "textContent",
      expect.stringContaining("Demande envoyée."),
    );
    expect(corps.at(-1)).toEqual({ prenom: "Hugo", email: "hugo@example.com" });
  });

  it("un lien inconnu ne dit rien de ce qu'il visait", async () => {
    await monterApplication(`/p/${JETON}`, {
      "GET /partages/Xk9fQ2vR7tLm4NaB8cWz3Q": () => probleme("partage-inconnu", 404),
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Ce lien n’existe pas" }),
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: "Demander un nouveau lien" })).toBeNull();
  });
});

describe("suivi des passages et file des segments", () => {
  it("coupe les passages à chaque pause et à chaque lot", () => {
    const suivi = new SuiviPassages();
    suivi.demarrer(0);
    expect(suivi.couper(10_000)).toEqual([{ debutMs: 0, finMs: 10_000 }]);
    suivi.arreter(15_000);
    suivi.demarrer(60_000);
    suivi.arreter(60_000);
    expect(suivi.couper(70_000)).toEqual([{ debutMs: 10_000, finMs: 15_000 }]);
    expect(suivi.enCours).toBe(false);
  });

  it("garde un segment après une coupure réseau, puis le renvoie avec le même numéro", async () => {
    const envoyes: number[] = [];
    let reseau = false;
    const file = new FileSegments((segment) => {
      if (!reseau) return Promise.reject(ProblemeApi.reseau());
      envoyes.push(segment.numero);
      return Promise.resolve();
    });

    file.ajouter({ versionId: MIX1, passages: [{ debutMs: 0, finMs: 1 }], positionMs: 1 });
    await file.vider();
    expect(file.enAttente).toBe(1);

    reseau = true;
    file.ajouter({ versionId: MIX1, passages: [{ debutMs: 1, finMs: 2 }], positionMs: 2 });
    await file.vider();
    expect(envoyes).toEqual([1, 2]);
    expect(file.enAttente).toBe(0);
  });

  it("écarte un segment refusé par l'API", async () => {
    const file = new FileSegments(() =>
      Promise.reject(new ProblemeApi("position-hors-duree", 422, "Hors du son.")),
    );
    file.ajouter({ versionId: MIX1, passages: [], positionMs: 0 });
    await file.vider();
    expect(file.enAttente).toBe(0);
  });

  it("formate la position à l'écran et pour les lecteurs d'écran", () => {
    expect(formaterPosition(72_000)).toBe("1:12");
    expect(positionParlee(72_000)).toBe("1 min 12 s");
    expect(positionParlee(5000)).toBe("5 s");
  });

  it("lit une position saisie au format m:ss", () => {
    expect(lirePosition("1:12")).toBe(72_000);
    expect(lirePosition(" 0:05 ")).toBe(5000);
    expect(lirePosition("1:75")).toBeUndefined();
    expect(lirePosition("72")).toBeUndefined();
  });
});
