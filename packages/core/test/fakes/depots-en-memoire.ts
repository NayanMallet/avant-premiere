import { EmailDejaUtilise } from "../../src/domain/erreurs.js";

import type {
  AccesPartage,
  Compte,
  DepotComptes,
  DepotInvites,
  DepotLiensConnexion,
  DepotPartages,
  Depots,
  DepotSessions,
  Email,
  IdCompte,
  IdInvite,
  IdPartage,
  IdSession,
  Invite,
  LienConnexion,
  Session,
  UniteDeTravail,
} from "../../src/index.js";

/**
 * Faux dépôts en mémoire, partagés par les tests du cœur et de l'API. Ils
 * respectent les mêmes garanties que la base (unicité de l'e-mail, écriture
 * conditionnelle du lien de connexion).
 */
export class ComptesEnMemoire implements DepotComptes {
  readonly lignes = new Map<IdCompte, Compte>();

  ajouter(compte: Compte): Promise<void> {
    if ([...this.lignes.values()].some((ligne) => ligne.email === compte.email)) {
      return Promise.reject(new EmailDejaUtilise());
    }
    this.lignes.set(compte.id, compte);
    return Promise.resolve();
  }

  trouverParId(id: IdCompte): Promise<Compte | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  trouverParEmail(email: Email): Promise<Compte | null> {
    return Promise.resolve(
      [...this.lignes.values()].find((ligne) => ligne.email === email) ?? null,
    );
  }

  enregistrer(compte: Compte): Promise<void> {
    this.lignes.set(compte.id, compte);
    return Promise.resolve();
  }
}

export class SessionsEnMemoire implements DepotSessions {
  readonly lignes = new Map<IdSession, Session>();

  ajouter(session: Session): Promise<void> {
    this.lignes.set(session.id, session);
    return Promise.resolve();
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<Session | null> {
    const session = [...this.lignes.values()].find(
      (ligne) => ligne.empreinteJeton === empreinteJeton,
    );
    return Promise.resolve(session ?? null);
  }

  prolonger(id: IdSession, expireLe: Date): Promise<void> {
    const session = this.lignes.get(id);
    if (session !== undefined) this.lignes.set(id, { ...session, expireLe });
    return Promise.resolve();
  }

  supprimer(id: IdSession): Promise<void> {
    this.lignes.delete(id);
    return Promise.resolve();
  }
}

export class LiensConnexionEnMemoire implements DepotLiensConnexion {
  readonly lignes = new Map<string, LienConnexion>();

  ajouter(lien: LienConnexion): Promise<void> {
    this.lignes.set(lien.empreinteJeton, lien);
    return Promise.resolve();
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<LienConnexion | null> {
    return Promise.resolve(this.lignes.get(empreinteJeton) ?? null);
  }

  marquerUtilise(empreinteJeton: string, maintenant: Date): Promise<boolean> {
    const lien = this.lignes.get(empreinteJeton);
    if (lien === undefined) return Promise.resolve(false);
    if (lien.utiliseLe !== null) return Promise.resolve(false);
    this.lignes.set(empreinteJeton, { ...lien, utiliseLe: maintenant });
    return Promise.resolve(true);
  }
}

export class InvitesEnMemoire implements DepotInvites {
  readonly lignes = new Map<IdInvite, Invite>();

  ajouter(invite: Invite): Promise<void> {
    this.lignes.set(invite.id, invite);
    return Promise.resolve();
  }

  trouverParId(id: IdInvite): Promise<Invite | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<Invite | null> {
    const invite = [...this.lignes.values()].find(
      (ligne) => ligne.empreinteJeton === empreinteJeton,
    );
    return Promise.resolve(invite ?? null);
  }

  enregistrer(invite: Invite): Promise<void> {
    this.lignes.set(invite.id, invite);
    return Promise.resolve();
  }
}

export class PartagesEnMemoire implements DepotPartages {
  /** Indexés par empreinte du jeton, comme en base. */
  readonly lignes = new Map<string, AccesPartage>();

  trouverParEmpreinte(empreinteJeton: string): Promise<AccesPartage | null> {
    return Promise.resolve(this.lignes.get(empreinteJeton) ?? null);
  }

  trouverParId(id: IdPartage): Promise<AccesPartage | null> {
    const partage = [...this.lignes.values()].find((ligne) => ligne.id === id);
    return Promise.resolve(partage ?? null);
  }
}

export class DepotsEnMemoire implements Depots, UniteDeTravail {
  readonly comptes = new ComptesEnMemoire();
  readonly sessions = new SessionsEnMemoire();
  readonly liensConnexion = new LiensConnexionEnMemoire();
  readonly invites = new InvitesEnMemoire();
  readonly partages = new PartagesEnMemoire();

  /** Pas de vraie transaction en mémoire : les tests d'intégration de l'infra la prouvent. */
  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T> {
    return travail(this);
  }
}
