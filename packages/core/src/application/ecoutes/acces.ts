import {
  NonAuthentifie,
  RessourceIntrouvable,
  SonPasPret,
  VersionInconnue,
} from "../../domain/erreurs.js";

import type { Ecoute } from "../../domain/ecoutes/ecoute.js";
import type {
  IdCompte,
  IdEcoute,
  IdInvite,
  IdSon,
  IdVersion,
} from "../../domain/valeurs/identifiants.js";
import type { Version } from "../../domain/versions/version.js";
import type { Identite } from "../identite.js";
import type { DepotEcoutes, DepotVersions } from "../ports/depots.js";
import type { StockageFichiers, UrlSignee } from "../ports/services.js";

/** Qui écoute : le compte s'il y a une session, sinon l'invité ; personne → 401. */
export interface Auditeur {
  readonly compteId: IdCompte | null;
  readonly inviteId: IdInvite | null;
}

export function exigerAuditeur(identite: Identite): Auditeur {
  if (identite.compte !== null) return { compteId: identite.compte.id, inviteId: null };
  if (identite.invite !== null) return { compteId: null, inviteId: identite.invite.id };
  throw new NonAuthentifie();
}

/** L'écoute, si c'est la personne qui l'a ouverte ; sinon 404 (OWASP API1). */
export async function ecouteDe(
  ecoutes: DepotEcoutes,
  identite: Identite,
  id: IdEcoute,
): Promise<Ecoute> {
  const ecoute = await ecoutes.trouverParId(id);
  const sienne =
    ecoute !== null &&
    ((ecoute.compteId !== null && ecoute.compteId === identite.compte?.id) ||
      (ecoute.inviteId !== null && ecoute.inviteId === identite.invite?.id));
  if (!sienne) throw new RessourceIntrouvable();
  return ecoute;
}

/** Une version jouable du son : la sienne, prête, avec sa copie d'écoute. */
export function estJouable(
  version: Version | null,
  sonId: IdSon,
): version is Version & {
  readonly cleEcoute: string;
  readonly dureeMs: number;
} {
  return (
    version !== null &&
    version.sonId === sonId &&
    version.statut === "pret" &&
    version.cleEcoute !== null &&
    version.dureeMs !== null
  );
}

/** Pour changer de version : une version d'un autre son, ou pas prête, est inconnue (422). */
export async function versionJouable(
  versions: DepotVersions,
  sonId: IdSon,
  id: IdVersion,
): Promise<Version & { readonly cleEcoute: string; readonly dureeMs: number }> {
  const version = await versions.trouverParId(id);
  if (!estJouable(version, sonId)) throw new VersionInconnue();
  return version;
}

/** Erreur à l'ouverture : une version absente est introuvable, une version en traitement pas prête. */
export function exigerJouable(
  version: Version | null,
  sonId: IdSon,
): asserts version is Version & { readonly cleEcoute: string; readonly dureeMs: number } {
  if (version?.sonId !== sonId) throw new RessourceIntrouvable();
  if (!estJouable(version, sonId)) throw new SonPasPret();
}

/** Une écoute et l'URL signée (5 min) de la copie d'écoute de sa version. */
export interface VueEcoute {
  readonly ecoute: Ecoute;
  readonly flux: UrlSignee;
}

export async function vueEcoute(
  stockage: StockageFichiers,
  ecoute: Ecoute,
  cleEcoute: string,
): Promise<VueEcoute> {
  return { ecoute, flux: await stockage.urlSignee(cleEcoute) };
}

/** R7 : dès la première écoute, le fichier de la version ne se remplace plus. */
export async function marquerEcoutee(
  versions: DepotVersions,
  version: Version,
  maintenant: Date,
): Promise<void> {
  if (version.ecouteeLe === null) await versions.enregistrer({ ...version, ecouteeLe: maintenant });
}
