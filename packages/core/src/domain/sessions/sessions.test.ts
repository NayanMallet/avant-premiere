import { describe, expect, it } from "vitest";

import {
  DUREE_LIEN_CONNEXION_MS,
  etatLienConnexion,
  expirationLienConnexion,
} from "./lien-connexion.js";
import {
  doitProlonger,
  DUREE_SESSION_MS,
  INTERVALLE_PROLONGATION_MS,
  nouvelleExpiration,
  sessionExpiree,
} from "./session.js";

import type { LienConnexion } from "./lien-connexion.js";
import type { Session } from "./session.js";

const MAINTENANT = new Date("2026-12-11T09:00:00.000Z");

function lien(surcharges: Partial<LienConnexion> = {}): LienConnexion {
  return {
    empreinteJeton: "e",
    compteId: "u_00000000000000000000000001",
    creeLe: MAINTENANT,
    expireLe: expirationLienConnexion(MAINTENANT),
    utiliseLe: null,
    ...surcharges,
  };
}

function session(expireLe: Date): Session {
  return {
    id: "se_00000000000000000000000001",
    compteId: "u_00000000000000000000000001",
    empreinteJeton: "e",
    creeLe: MAINTENANT,
    expireLe,
  };
}

describe("lien de connexion", () => {
  it("R18 — vit 15 minutes", () => {
    expect(expirationLienConnexion(MAINTENANT).getTime() - MAINTENANT.getTime()).toBe(
      15 * 60 * 1000,
    );
  });

  it("R18 — est utilisable avant ses 15 minutes", () => {
    const presqueExpire = new Date(MAINTENANT.getTime() + DUREE_LIEN_CONNEXION_MS - 1);
    expect(etatLienConnexion(lien(), presqueExpire)).toBe("utilisable");
  });

  it("R18 — n'est plus utilisable à 15 minutes pile", () => {
    const expire = new Date(MAINTENANT.getTime() + DUREE_LIEN_CONNEXION_MS);
    expect(etatLienConnexion(lien(), expire)).toBe("expire");
  });

  it("R18 — ne sert qu'une fois", () => {
    expect(etatLienConnexion(lien({ utiliseLe: MAINTENANT }), MAINTENANT)).toBe("deja-utilise");
  });
});

describe("session", () => {
  it("expire 30 jours après la dernière prolongation", () => {
    expect(nouvelleExpiration(MAINTENANT).getTime() - MAINTENANT.getTime()).toBe(DUREE_SESSION_MS);
  });

  it("est expirée à l'instant de son expiration", () => {
    expect(sessionExpiree(session(MAINTENANT), MAINTENANT)).toBe(true);
    expect(sessionExpiree(session(nouvelleExpiration(MAINTENANT)), MAINTENANT)).toBe(false);
  });

  it("ne se prolonge pas à chaque requête, seulement une fois par jour", () => {
    const fraiche = session(nouvelleExpiration(MAINTENANT));
    const unPeuPlusTard = new Date(MAINTENANT.getTime() + INTERVALLE_PROLONGATION_MS - 1);
    const unJourPlusTard = new Date(MAINTENANT.getTime() + INTERVALLE_PROLONGATION_MS + 1);
    expect(doitProlonger(fraiche, unPeuPlusTard)).toBe(false);
    expect(doitProlonger(fraiche, unJourPlusTard)).toBe(true);
  });
});
