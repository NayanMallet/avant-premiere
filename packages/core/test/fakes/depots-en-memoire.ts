import { AdresseDejaPrise, EmailDejaUtilise } from "../../src/domain/erreurs.js";
import { decalage, DETAILS_PROFIL_VIDES, etatPartage } from "../../src/index.js";

import { CommentairesEnMemoire, SondagesEnMemoire, VotesEnMemoire } from "./avis-en-memoire.js";
import { ExportsEnMemoire } from "./exports-en-memoire.js";
import { ProjetsEnMemoire, StatistiquesEnMemoire } from "./projets-en-memoire.js";

import type {
  DemandeLien,
  ElementBibliotheque,
  TriBibliotheque,
  DepotDemandesLien,
  DepotEcoutes,
  DepotSegments,
  Ecoute,
  FiltresPartages,
  IdEcoute,
  Partage,
  Preferences,
  PreferencesNotifications,
  ResultatSegment,
  Segment,
  DepotArtistes,
  DepotSons,
  DepotVersions,
  FiltresSons,
  IdSon,
  IdVersion,
  Page,
  PageDe,
  NouveauProfil,
  ProfilArtiste,
  ResumeSon,
  SonPublie,
  TriSonsPublics,
  Slug,
  Son,
  Version,
  Compte,
  DepotComptes,
  DepotInvites,
  DepotLiensConnexion,
  ConfirmationEmail,
  DepotConfirmationsEmail,
  DepotPartages,
  DepotPreferences,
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
  Votant,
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

  listerSuppressionsEchues(maintenant: Date): Promise<readonly Compte[]> {
    return Promise.resolve(
      [...this.lignes.values()].filter(
        (compte) =>
          compte.suppressionPrevueLe !== null &&
          compte.suppressionPrevueLe.getTime() <= maintenant.getTime(),
      ),
    );
  }

  supprimer(id: IdCompte): Promise<void> {
    this.lignes.delete(id);
    return Promise.resolve();
  }

  enregistrer(compte: Compte): Promise<void> {
    const autres = [...this.lignes.values()].filter((ligne) => ligne.id !== compte.id);
    if (autres.some((ligne) => ligne.email === compte.email)) {
      return Promise.reject(new EmailDejaUtilise());
    }
    this.lignes.set(compte.id, compte);
    return Promise.resolve();
  }
}

/** Efface d'une table en mémoire les lignes expirées avant la date ; renvoie leur nombre. */
function effacerExpirees<K, V extends { readonly expireLe: Date }>(
  lignes: Map<K, V>,
  avant: Date,
): Promise<number> {
  let effacees = 0;
  for (const [cle, ligne] of [...lignes]) {
    if (ligne.expireLe < avant) {
      lignes.delete(cle);
      effacees += 1;
    }
  }
  return Promise.resolve(effacees);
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

  supprimerAutres(compteId: IdCompte, sauf: IdSession): Promise<void> {
    for (const session of [...this.lignes.values()]) {
      if (session.compteId === compteId && session.id !== sauf) this.lignes.delete(session.id);
    }
    return Promise.resolve();
  }

  supprimerExpirees(avant: Date): Promise<number> {
    return effacerExpirees(this.lignes, avant);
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

  supprimerExpires(avant: Date): Promise<number> {
    return effacerExpirees(this.lignes, avant);
  }
}

export class ConfirmationsEmailEnMemoire implements DepotConfirmationsEmail {
  readonly lignes = new Map<string, ConfirmationEmail>();

  ajouter(confirmation: ConfirmationEmail): Promise<void> {
    this.lignes.set(confirmation.empreinteJeton, confirmation);
    return Promise.resolve();
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<ConfirmationEmail | null> {
    return Promise.resolve(this.lignes.get(empreinteJeton) ?? null);
  }

  marquerUtilisee(empreinteJeton: string, maintenant: Date): Promise<boolean> {
    const confirmation = this.lignes.get(empreinteJeton);
    if (confirmation?.utiliseLe !== null) return Promise.resolve(false);
    this.lignes.set(empreinteJeton, { ...confirmation, utiliseLe: maintenant });
    return Promise.resolve(true);
  }

  supprimerExpirees(avant: Date): Promise<number> {
    return effacerExpirees(this.lignes, avant);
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

  compterDepuis(partageId: IdPartage, depuis: Date): Promise<number> {
    const recents = [...this.lignes.values()].filter(
      (ligne) => ligne.partageId === partageId && ligne.creeLe >= depuis,
    );
    return Promise.resolve(recents.length);
  }
}

export class PartagesEnMemoire implements DepotPartages {
  /** Indexés par empreinte du jeton, comme en base. */
  readonly lignes = new Map<string, Partage>();

  constructor(private readonly ecoutes: EcoutesEnMemoire) {}

  ecoutesParCompte(compteId: IdCompte): Promise<readonly Partage[]> {
    const ids = new Set(
      [...this.ecoutes.lignes.values()]
        .filter((ecoute) => ecoute.compteId === compteId)
        .map((ecoute) => ecoute.partageId),
    );
    return Promise.resolve([...this.lignes.values()].filter((partage) => ids.has(partage.id)));
  }

  ajouter(partage: Partage): Promise<void> {
    this.lignes.set(partage.empreinteJeton, partage);
    return Promise.resolve();
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<Partage | null> {
    return Promise.resolve(this.lignes.get(empreinteJeton) ?? null);
  }

  trouverParId(id: IdPartage): Promise<Partage | null> {
    return Promise.resolve(this.parId(id) ?? null);
  }

  lister(
    artisteId: IdCompte,
    filtres: FiltresPartages,
    maintenant: Date,
    page: Page,
  ): Promise<PageDe<Partage>> {
    const retenus = [...this.lignes.values()]
      .filter(
        (partage) =>
          partage.artisteId === artisteId &&
          (filtres.avecMasques === true || partage.masqueLe === null) &&
          (filtres.cibleType === undefined || partage.cible.type === filtres.cibleType) &&
          (filtres.cibleId === undefined || partage.cible.id === filtres.cibleId) &&
          (filtres.actif === undefined ||
            (etatPartage(partage, maintenant) === "valide") === filtres.actif),
      )
      .toSorted((a, b) => b.creeLe.getTime() - a.creeLe.getTime());
    const debut = decalage(page);
    return Promise.resolve({
      elements: retenus.slice(debut, debut + page.limit),
      total: retenus.length,
    });
  }

  masquer(id: IdPartage, masqueLe: Date): Promise<boolean> {
    const partage = this.parId(id);
    if (partage?.masqueLe !== null) return Promise.resolve(false);
    this.lignes.set(partage.empreinteJeton, { ...partage, masqueLe });
    return Promise.resolve(true);
  }

  revoquer(id: IdPartage, revoqueLe: Date, motif: string | null): Promise<boolean> {
    const partage = this.parId(id);
    if (partage?.revoqueLe !== null) return Promise.resolve(false);
    this.lignes.set(partage.empreinteJeton, { ...partage, revoqueLe, motifRevocation: motif });
    return Promise.resolve(true);
  }

  revoquerTousDe(artisteId: IdCompte, revoqueLe: Date, motif: string): Promise<void> {
    for (const [cle, partage] of this.lignes) {
      if (partage.artisteId === artisteId && partage.revoqueLe === null) {
        this.lignes.set(cle, { ...partage, revoqueLe, motifRevocation: motif });
      }
    }
    return Promise.resolve();
  }

  retablirRevoques(artisteId: IdCompte, revoqueLe: Date, motif: string): Promise<void> {
    for (const [cle, partage] of this.lignes) {
      if (
        partage.artisteId === artisteId &&
        partage.revoqueLe?.getTime() === revoqueLe.getTime() &&
        partage.motifRevocation === motif
      ) {
        this.lignes.set(cle, { ...partage, revoqueLe: null, motifRevocation: null });
      }
    }
    return Promise.resolve();
  }

  consommerEcoute(id: IdPartage): Promise<boolean> {
    const partage = this.parId(id);
    if (partage === undefined) return Promise.resolve(false);
    if (partage.ecoutesMax !== null && partage.ecoutesUtilisees >= partage.ecoutesMax) {
      return Promise.resolve(false);
    }
    this.lignes.set(partage.empreinteJeton, {
      ...partage,
      ecoutesUtilisees: partage.ecoutesUtilisees + 1,
    });
    return Promise.resolve(true);
  }

  private parId(id: IdPartage): Partage | undefined {
    return [...this.lignes.values()].find((ligne) => ligne.id === id);
  }
}

export class DemandesLienEnMemoire implements DepotDemandesLien {
  readonly lignes: DemandeLien[] = [];

  ajouter(demande: DemandeLien): Promise<void> {
    this.lignes.push(demande);
    return Promise.resolve();
  }

  listerDuPartage(partageId: IdPartage, page: Page): Promise<PageDe<DemandeLien>> {
    const retenues = this.lignes
      .filter((demande) => demande.partageId === partageId)
      .toSorted((a, b) => b.demandeeLe.getTime() - a.demandeeLe.getTime());
    const debut = decalage(page);
    return Promise.resolve({
      elements: retenues.slice(debut, debut + page.limit),
      total: retenues.length,
    });
  }
}

/** Ce que la bibliothèque lit hors des écoutes : le son, son artiste, les invités rattachés. */
export interface ContexteBibliotheque {
  decrire(sonId: IdSon): Omit<ElementBibliotheque, "sonId" | "reprise" | "ajouteLe"> | null;
  invitesDuCompte(compteId: IdCompte): readonly IdInvite[];
}

export class EcoutesEnMemoire implements DepotEcoutes {
  readonly lignes = new Map<IdEcoute, Ecoute>();

  constructor(private readonly contexte?: ContexteBibliotheque) {}

  bibliotheque(
    compteId: IdCompte,
    tri: TriBibliotheque,
    page: Page,
  ): Promise<PageDe<ElementBibliotheque>> {
    const invites = new Set(this.contexte?.invitesDuCompte(compteId) ?? []);
    const miennes = [...this.lignes.values()]
      .filter((e) => e.compteId === compteId || (e.inviteId !== null && invites.has(e.inviteId)))
      .toSorted((a, b) => a.ouverteLe.getTime() - b.ouverteLe.getTime());
    const parSon = new Map<IdSon, ElementBibliotheque>();
    for (const ecoute of miennes) {
      const description = this.contexte?.decrire(ecoute.sonId);
      if (description === null || description === undefined) continue;
      parSon.set(ecoute.sonId, {
        ...description,
        sonId: ecoute.sonId,
        reprise: { versionId: ecoute.versionId, positionMs: ecoute.positionMs },
        ajouteLe: parSon.get(ecoute.sonId)?.ajouteLe ?? ecoute.ouverteLe,
      });
    }
    const elements = [...parSon.values()].toSorted((a, b) =>
      tri === "ajouteLe"
        ? a.ajouteLe.getTime() - b.ajouteLe.getTime()
        : b.ajouteLe.getTime() - a.ajouteLe.getTime(),
    );
    return Promise.resolve({
      elements: elements.slice(decalage(page), decalage(page) + page.limit),
      total: elements.length,
    });
  }

  duVotant(partageId: IdPartage, votant: Votant): Promise<readonly Ecoute[]> {
    return Promise.resolve(
      [...this.lignes.values()]
        .filter(
          (e) =>
            e.partageId === partageId &&
            (votant.compteId === null
              ? e.inviteId === votant.inviteId
              : e.compteId === votant.compteId),
        )
        .toSorted((a, b) => a.ouverteLe.getTime() - b.ouverteLe.getTime()),
    );
  }

  ajouter(ecoute: Ecoute): Promise<void> {
    this.lignes.set(ecoute.id, ecoute);
    return Promise.resolve();
  }

  trouverParId(id: IdEcoute): Promise<Ecoute | null> {
    return Promise.resolve(this.lignes.get(id) ?? null);
  }

  enregistrer(ecoute: Ecoute): Promise<void> {
    this.lignes.set(ecoute.id, ecoute);
    return Promise.resolve();
  }
}

export class SegmentsEnMemoire implements DepotSegments {
  readonly lignes = new Map<string, Segment>();

  ajouterSiNouveau(segment: Segment): Promise<ResultatSegment> {
    const cle = `${segment.ecouteId}#${String(segment.numero)}`;
    const existant = this.lignes.get(cle);
    if (existant !== undefined) return Promise.resolve({ cree: false, existant });
    this.lignes.set(cle, segment);
    return Promise.resolve({ cree: true });
  }
}

export class ArtistesEnMemoire implements DepotArtistes {
  readonly lignes = new Map<IdCompte, ProfilArtiste>();

  ajouterAvecAdresseLibre(
    profil: NouveauProfil,
    adresses: readonly Slug[],
  ): Promise<ProfilArtiste> {
    const prises = new Set([...this.lignes.values()].map((ligne) => ligne.slug));
    const slug = adresses.find((adresse) => !prises.has(adresse));
    if (slug === undefined) return Promise.reject(new AdresseDejaPrise(adresses.at(-1) ?? ""));
    const complet = { ...DETAILS_PROFIL_VIDES, ...profil, slug };
    this.lignes.set(profil.compteId, complet);
    return Promise.resolve(complet);
  }

  trouverParCompte(compteId: IdCompte): Promise<ProfilArtiste | null> {
    return Promise.resolve(this.lignes.get(compteId) ?? null);
  }

  trouverParSlug(slug: Slug): Promise<ProfilArtiste | null> {
    return Promise.resolve([...this.lignes.values()].find((l) => l.slug === slug) ?? null);
  }

  enregistrer(profil: ProfilArtiste): Promise<void> {
    const autre = [...this.lignes.values()].find(
      (ligne) => ligne.slug === profil.slug && ligne.compteId !== profil.compteId,
    );
    if (autre !== undefined) return Promise.reject(new AdresseDejaPrise(profil.slug));
    this.lignes.set(profil.compteId, profil);
    return Promise.resolve();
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

  constructor(
    private readonly versions: VersionsEnMemoire,
    private readonly projets: ProjetsEnMemoire,
  ) {}

  listerIds(artisteId: IdCompte): Promise<readonly IdSon[]> {
    return Promise.resolve(
      [...this.lignes.values()].filter((son) => son.artisteId === artisteId).map((son) => son.id),
    );
  }

  listerPublies(
    artisteId: IdCompte,
    maintenant: Date,
    tri: TriSonsPublics,
    page: Page,
  ): Promise<PageDe<SonPublie>> {
    const publies: SonPublie[] = [];
    for (const son of this.lignes.values()) {
      const publie = this.publie(son, artisteId, maintenant);
      if (publie !== null) publies.push(publie);
    }
    const sens = tri === "publieLe" ? 1 : -1;
    publies.sort((a, b) => sens * (a.publieLe.getTime() - b.publieLe.getTime()));
    const debut = decalage(page);
    return Promise.resolve({
      elements: publies.slice(debut, debut + page.limit),
      total: publies.length,
    });
  }

  private publie(son: Son, artisteId: IdCompte, maintenant: Date): SonPublie | null {
    const principale = this.versions.lignes.get(son.versionPrincipaleId);
    const publieLe = son.publieLe ?? son.creeLe;
    const visible =
      son.visibilite === "publique" ||
      (son.visibilite === "programmee" && publieLe.getTime() <= maintenant.getTime());
    if (son.artisteId !== artisteId || !visible) return null;
    if (principale?.statut !== "pret" || principale.dureeMs === null) return null;
    return { son, dureeMs: principale.dureeMs, publieLe };
  }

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
    this.projets.oublierSon(id);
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
          (filtres.projetId === undefined ||
            (this.projets.sons.get(filtres.projetId) ?? []).some(
              (entree) => entree.sonId === resume.son.id,
            )) &&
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

  listerParIds(artisteId: IdCompte, ids: readonly IdSon[]): Promise<readonly Son[]> {
    return Promise.resolve(
      ids.flatMap((id) => {
        const son = this.lignes.get(id);
        return son?.artisteId === artisteId ? [son] : [];
      }),
    );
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

export class PreferencesEnMemoire implements DepotPreferences {
  readonly lignes = new Map<IdCompte, Preferences>();
  readonly notifications = new Map<IdCompte, PreferencesNotifications>();

  lire(compteId: IdCompte): Promise<Preferences | null> {
    return Promise.resolve(this.lignes.get(compteId) ?? null);
  }

  enregistrer(compteId: IdCompte, preferences: Preferences): Promise<void> {
    this.lignes.set(compteId, preferences);
    return Promise.resolve();
  }

  lireNotifications(compteId: IdCompte): Promise<PreferencesNotifications | null> {
    return Promise.resolve(this.notifications.get(compteId) ?? null);
  }

  enregistrerNotifications(
    compteId: IdCompte,
    preferences: PreferencesNotifications,
  ): Promise<void> {
    this.notifications.set(compteId, preferences);
    return Promise.resolve();
  }
}

export class DepotsEnMemoire implements Depots, UniteDeTravail {
  readonly comptes = new ComptesEnMemoire();
  readonly sessions = new SessionsEnMemoire();
  readonly liensConnexion = new LiensConnexionEnMemoire();
  readonly confirmationsEmail = new ConfirmationsEmailEnMemoire();
  readonly invites = new InvitesEnMemoire();
  readonly ecoutes = new EcoutesEnMemoire({
    decrire: (sonId) => {
      const son = this.sons.lignes.get(sonId);
      const profil = son === undefined ? undefined : this.artistes.lignes.get(son.artisteId);
      if (son === undefined || profil === undefined) return null;
      return { titre: son.titre, artiste: { slug: profil.slug, nomScene: profil.nomScene } };
    },
    invitesDuCompte: (compteId) =>
      [...this.invites.lignes.values()]
        .filter((invite) => invite.compteId === compteId)
        .map((invite) => invite.id),
  });
  readonly partages = new PartagesEnMemoire(this.ecoutes);
  readonly demandesLien = new DemandesLienEnMemoire();
  readonly segments = new SegmentsEnMemoire();
  readonly artistes = new ArtistesEnMemoire();
  readonly versions = new VersionsEnMemoire();
  readonly projets = new ProjetsEnMemoire();
  readonly sons = new SonsEnMemoire(this.versions, this.projets);
  readonly commentaires = new CommentairesEnMemoire();
  readonly votes = new VotesEnMemoire();
  readonly preferences = new PreferencesEnMemoire();
  readonly exports = new ExportsEnMemoire();
  readonly sondages = new SondagesEnMemoire(this.votes);
  readonly statistiques = new StatistiquesEnMemoire({
    ecoutes: this.ecoutes,
    segments: this.segments,
    invites: this.invites,
    sondages: this.sondages,
    votes: this.votes,
    versionsDuSon: (sonId) =>
      [...this.versions.lignes.values()]
        .filter((version) => version.sonId === sonId)
        .map((version) => version.id),
  });

  /** Pas de vraie transaction en mémoire : les tests d'intégration de l'infra la prouvent. */
  executer<T>(travail: (depots: Depots) => Promise<T>): Promise<T> {
    return travail(this);
  }
}
