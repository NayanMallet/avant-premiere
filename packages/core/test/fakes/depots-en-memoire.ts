import { AdresseDejaPrise, EmailDejaUtilise } from "../../src/domain/erreurs.js";
import { decalage } from "../../src/index.js";

import type {
  AccesPartage,
  DepotArtistes,
  DepotSons,
  DepotVersions,
  FiltresSons,
  IdSon,
  IdVersion,
  Page,
  PageDe,
  ProfilArtiste,
  ResumeSon,
  Slug,
  Son,
  Version,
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

export class ArtistesEnMemoire implements DepotArtistes {
  readonly lignes = new Map<IdCompte, ProfilArtiste>();

  ajouterAvecAdresseLibre(
    profil: Omit<ProfilArtiste, "slug">,
    adresses: readonly Slug[],
  ): Promise<ProfilArtiste> {
    const prises = new Set([...this.lignes.values()].map((ligne) => ligne.slug));
    const slug = adresses.find((adresse) => !prises.has(adresse));
    if (slug === undefined) return Promise.reject(new AdresseDejaPrise(adresses.at(-1) ?? ""));
    const complet = { ...profil, slug };
    this.lignes.set(profil.compteId, complet);
    return Promise.resolve(complet);
  }

  trouverParCompte(compteId: IdCompte): Promise<ProfilArtiste | null> {
    return Promise.resolve(this.lignes.get(compteId) ?? null);
  }
}

export class VersionsEnMemoire implements DepotVersions {
  readonly lignes = new Map<IdVersion, Version>();

  ajouter(version: Version): Promise<void> {
    this.lignes.set(version.id, version);
    return Promise.resolve();
  }

  trouverParId(id: IdVersion): Promise<Version | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  listerDuSon(sonId: IdSon): Promise<readonly Version[]> {
    return Promise.resolve(
      [...this.lignes.values()]
        .filter((ligne) => ligne.sonId === sonId)
        .toSorted((a, b) => a.position - b.position),
    );
  }

  enregistrer(version: Version): Promise<void> {
    if (this.lignes.has(version.id)) this.lignes.set(version.id, version);
    return Promise.resolve();
  }

  supprimer(id: IdVersion): Promise<void> {
    this.lignes.delete(id);
    return Promise.resolve();
  }
}

const COMPARER_SONS: Readonly<Record<FiltresSons["tri"], (a: Son, b: Son) => number>> = {
  "-creeLe": (a, b) => b.creeLe.getTime() - a.creeLe.getTime(),
  creeLe: (a, b) => a.creeLe.getTime() - b.creeLe.getTime(),
  titre: (a, b) => a.titre.localeCompare(b.titre, "fr"),
  // Les écoutes arrivent avec le jalon M3 : d'ici là, toutes à zéro, ordre de création.
  "-ecoutes": (a, b) => b.creeLe.getTime() - a.creeLe.getTime(),
};

export class SonsEnMemoire implements DepotSons {
  readonly lignes = new Map<IdSon, Son>();

  constructor(private readonly versions: VersionsEnMemoire) {}

  ajouter(son: Son): Promise<void> {
    this.lignes.set(son.id, son);
    return Promise.resolve();
  }

  trouverParId(id: IdSon): Promise<Son | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  enregistrer(son: Son): Promise<void> {
    const conflit = [...this.lignes.values()].some(
      (ligne) =>
        ligne.id !== son.id &&
        ligne.artisteId === son.artisteId &&
        son.slug !== null &&
        ligne.slug === son.slug,
    );
    if (conflit) return Promise.reject(new AdresseDejaPrise(son.slug ?? ""));
    this.lignes.set(son.id, son);
    return Promise.resolve();
  }

  supprimer(id: IdSon): Promise<void> {
    this.lignes.delete(id);
    for (const version of [...this.versions.lignes.values()]) {
      if (version.sonId === id) this.versions.lignes.delete(version.id);
    }
    return Promise.resolve();
  }

  lister(artisteId: IdCompte, filtres: FiltresSons, page: Page): Promise<PageDe<ResumeSon>> {
    const recherche = filtres.recherche?.toLowerCase();
    const resumes = [...this.lignes.values()]
      .filter((son) => son.artisteId === artisteId)
      .map((son) => this.resumer(son))
      .filter(
        (resume) =>
          // Aucun projet avant le jalon M5 : un filtre par projet ne garde rien.
          filtres.projetId === undefined &&
          (filtres.visibilite === undefined || resume.son.visibilite === filtres.visibilite) &&
          (filtres.statut === undefined || resume.statut === filtres.statut) &&
          (recherche === undefined ||
            resume.son.titre.toLowerCase().includes(recherche) ||
            resume.son.tags.some((tag) => tag.toLowerCase().includes(recherche))),
      )
      .toSorted((a, b) => COMPARER_SONS[filtres.tri](a.son, b.son));
    const debut = decalage(page);
    return Promise.resolve({
      elements: resumes.slice(debut, debut + page.limit),
      total: resumes.length,
    });
  }

  private resumer(son: Son): ResumeSon {
    const versions = [...this.versions.lignes.values()].filter((v) => v.sonId === son.id);
    const principale = versions.find((version) => version.id === son.versionPrincipaleId);
    return {
      son,
      statut: principale?.statut ?? "attente_audio",
      dureeMs: principale?.dureeMs ?? null,
      versions: versions.length,
    };
  }
}

export class DepotsEnMemoire implements Depots, UniteDeTravail {
  readonly comptes = new ComptesEnMemoire();
  readonly sessions = new SessionsEnMemoire();
  readonly liensConnexion = new LiensConnexionEnMemoire();
  readonly invites = new InvitesEnMemoire();
  readonly partages = new PartagesEnMemoire();
  readonly artistes = new ArtistesEnMemoire();
  readonly versions = new VersionsEnMemoire();
  readonly sons = new SonsEnMemoire(this.versions);

  /** Pas de vraie transaction en mémoire : les tests d'intégration de l'infra la prouvent. */
  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T> {
    return travail(this);
  }
}
