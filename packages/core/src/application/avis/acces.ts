import { RessourceIntrouvable } from "../../domain/erreurs.js";
import { etatPartage, exigerPartageAccessible } from "../../domain/partages/partage.js";
import { estPublic } from "../../domain/sons/son.js";
import { sonIdsDuPartage } from "../partages/sons-du-partage.js";

import type { Partage } from "../../domain/partages/partage.js";
import type { Sondage } from "../../domain/sondages/sondage.js";
import type { Son } from "../../domain/sons/son.js";
import type { IdSon, IdSondage } from "../../domain/valeurs/identifiants.js";
import type { Identite } from "../identite.js";
import type {
  DepotInvites,
  DepotPartages,
  DepotProjets,
  DepotSondages,
  DepotSons,
} from "../ports/depots.js";

/**
 * Comment une personne atteint un son ou un sondage : en propriétaire, par un
 * partage (le sien d'invité, ou ceux par lesquels son compte a écouté), ou,
 * pour un son public, sans partage du tout.
 */
export interface Acces {
  readonly proprietaire: boolean;
  /** Le partage qui ouvre l'accès ; null pour l'artiste ou un son public. */
  readonly partage: Partage | null;
}

export interface AccesSon extends Acces {
  readonly son: Son;
}

export interface AccesSondage extends Acces {
  readonly sondage: Sondage;
}

export interface DepotsAcces {
  readonly partages: DepotPartages;
  readonly invites: DepotInvites;
}

/** Les partages qui donnent à cette identité un accès de proche. */
async function partagesDe(depots: DepotsAcces, identite: Identite): Promise<readonly Partage[]> {
  const trouves: Partage[] = [];
  if (identite.invite !== null) {
    const invite = await depots.invites.trouverParId(identite.invite.id);
    const partage = invite === null ? null : await depots.partages.trouverParId(invite.partageId);
    if (partage !== null) trouves.push(partage);
  }
  if (identite.compte !== null) {
    trouves.push(...(await depots.partages.ecoutesParCompte(identite.compte.id)));
  }
  return trouves;
}

/** Un lien coupé (expiré ou révoqué) ; un lien épuisé laisse encore donner son avis. */
function estCoupe(partage: Partage, maintenant: Date): boolean {
  const etat = etatPartage(partage, maintenant);
  return etat === "expire" || etat === "revoque";
}

/** Le partage vivant s'il y en a un, sinon un partage coupé (pour répondre 410), sinon aucun. */
function meilleurPartage(candidats: readonly Partage[], maintenant: Date): Partage | null {
  return candidats.find((partage) => !estCoupe(partage, maintenant)) ?? candidats[0] ?? null;
}

/** Accès en lecture à un son (un partage de projet couvre ses sons) : 404 si la personne n'y a pas accès, ou plus (R11). */
export async function accesAuSon(
  depots: DepotsAcces & { readonly sons: DepotSons; readonly projets: DepotProjets },
  identite: Identite,
  sonId: IdSon,
  maintenant: Date,
): Promise<AccesSon> {
  const son = await depots.sons.trouverParId(sonId);
  if (son === null) throw new RessourceIntrouvable();
  if (son.artisteId === identite.compte?.id) return { son, proprietaire: true, partage: null };
  const partages = await partagesDe(depots, identite);
  const couverts = await Promise.all(partages.map((partage) => sonIdsDuPartage(depots, partage)));
  const candidats = partages.filter((_, index) => couverts[index]?.includes(sonId) === true);
  const partage = meilleurPartage(candidats, maintenant);
  if (partage !== null && !estCoupe(partage, maintenant)) {
    return { son, proprietaire: false, partage };
  }
  if (estPublic(son.visibilite)) return { son, proprietaire: false, partage: null };
  if (partage === null) throw new RessourceIntrouvable();
  return { son, proprietaire: false, partage };
}

/** Accès à un sondage : son artiste, ou un proche dont le partage le propose. */
export async function accesAuSondage(
  depots: DepotsAcces & { readonly sondages: DepotSondages },
  identite: Identite,
  sondageId: IdSondage,
  maintenant: Date,
): Promise<AccesSondage> {
  const sondage = await depots.sondages.trouverParId(sondageId);
  if (sondage === null) throw new RessourceIntrouvable();
  if (sondage.artisteId === identite.compte?.id) {
    return { sondage, proprietaire: true, partage: null };
  }
  // Jalon M4 : un sondage s'ouvre par le partage d'un son qui le propose.
  const candidats = (await partagesDe(depots, identite)).filter(
    (partage) => partage.sondageId === sondageId,
  );
  const partage = meilleurPartage(candidats, maintenant);
  if (partage === null) throw new RessourceIntrouvable();
  return { sondage, proprietaire: false, partage };
}

/** Lire : un lien coupé ne montre plus rien (404, la table ne prévoit pas de 410 ici). */
export function exigerLecture(acces: Acces, maintenant: Date): void {
  if (acces.partage !== null && estCoupe(acces.partage, maintenant)) {
    throw new RessourceIntrouvable();
  }
}

/** Agir (commenter, voter) : un lien coupé répond 410 avec le seul nom de l'artiste (R10). */
export function exigerAction(acces: Acces, maintenant: Date): void {
  if (acces.partage !== null) {
    exigerPartageAccessible(acces.partage, maintenant, { epuiseAccepte: true });
  }
}
