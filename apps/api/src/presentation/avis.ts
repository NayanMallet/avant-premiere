import type { CorpsReponse } from "../contrat/types.js";
import type {
  Cloture,
  Commentaire,
  ListeCommentaires,
  OptionSondage,
  Resultats,
  LigneSondage,
  Sondage,
  StatutSondage,
  Vote,
  VueOption,
  VueSondage,
} from "@avant-premiere/core";

export const cheminCommentaire = (id: string): string => `/v1/commentaires/${id}`;
export const cheminSondage = (id: string): string => `/v1/sondages/${id}`;

/** Ligne 65 : l'auteur tel qu'il a choisi d'apparaître, jamais son identifiant. */
export function presenterCommentaire(commentaire: Commentaire): CorpsReponse<"commenterSon", 201> {
  return {
    id: commentaire.id,
    sonId: commentaire.sonId,
    versionId: commentaire.versionId,
    auteur: { prenom: commentaire.auteur.prenom, anonyme: commentaire.auteur.anonyme },
    positionMs: commentaire.positionMs,
    texte: commentaire.texte,
    creeLe: commentaire.creeLe.toISOString(),
  };
}

export interface ParametresPage {
  readonly version_id?: string;
  readonly depuis_ms?: number;
  readonly jusqu_a_ms?: number;
  readonly limit: number;
}

/** Ligne 66 : la page, et l'adresse de la suivante avec les mêmes filtres. */
export function presenterCommentaires(
  sonId: string,
  liste: ListeCommentaires,
  parametres: ParametresPage,
): CorpsReponse<"listerCommentaires", 200> {
  let suivant: string | null = null;
  if (liste.suivant !== null) {
    const recherche = new URLSearchParams();
    for (const [cle, valeur] of Object.entries(parametres)) {
      if (valeur !== undefined) recherche.set(cle, String(valeur));
    }
    recherche.set("apres", liste.suivant);
    suivant = `/v1/sons/${sonId}/commentaires?${recherche.toString()}`;
  }
  return {
    elements: liste.elements.map(presenterCommentaire),
    visiblesApresTonAvis: liste.visiblesApresTonAvis,
    pagination: { limit: parametres.limit, suivant },
  };
}

type OptionPresentee = CorpsReponse<"lireSondage", 200>["options"][number];

function presenterOption(option: VueOption | OptionSondage): OptionPresentee {
  const { cible } = option;
  return cible.type === "version"
    ? { id: option.id, libelle: option.libelle, versionId: cible.versionId }
    : {
        id: option.id,
        libelle: option.libelle,
        sonId: cible.sonId,
        debutMs: cible.debutMs,
        finMs: cible.finMs,
      };
}

type Liens = NonNullable<CorpsReponse<"lireSondage", 200>["liens"]>;

/** Les actions offertes, selon qui regarde et où en est le sondage (HATEOAS). */
function liensSondage(vue: VueSondage): Liens {
  const chemin = cheminSondage(vue.sondage.id);
  const ouvert = vue.statut === "ouvert";
  const liens: Liens = { self: { href: chemin } };
  if (vue.resultatsVisibles) liens.resultats = { href: `${chemin}/resultats` };
  if (vue.proprietaire) {
    if (ouvert) liens.clore = { href: `${chemin}/cloture`, methode: "POST" };
    return liens;
  }
  if (ouvert && vue.vote === null) liens.voter = { href: `${chemin}/votes`, methode: "POST" };
  if (ouvert && vue.vote !== null) {
    liens.changerVote = { href: `${chemin}/votes/moi`, methode: "PUT" };
  }
  return liens;
}

function base(sondage: Sondage, statut: StatutSondage) {
  return {
    id: sondage.id,
    question: sondage.question,
    aveugle: sondage.aveugle,
    statut,
    clotureLe: (sondage.closLe ?? sondage.clotureLe)?.toISOString() ?? null,
    resultatsVisibles: sondage.resultatsVisibles,
  };
}

/** Ligne 70 : les options vues par cette personne, et ce qu'elle peut faire. */
export function presenterSondage(vue: VueSondage): CorpsReponse<"lireSondage", 200> {
  return {
    ...base(vue.sondage, vue.statut),
    options: vue.options.map(presenterOption),
    liens: liensSondage(vue),
  };
}

/** Ligne 68 : le sondage tel que l'artiste vient de le créer. */
export function presenterSondageCree(sondage: Sondage): CorpsReponse<"creerSondage", 201> {
  const chemin = cheminSondage(sondage.id);
  return {
    ...base(sondage, "ouvert"),
    options: sondage.options.map(presenterOption),
    liens: {
      self: { href: chemin },
      resultats: { href: `${chemin}/resultats` },
      clore: { href: `${chemin}/cloture`, methode: "POST" },
    },
  };
}

export function presenterSondageResume({
  sondage,
  votants,
  statut,
}: LigneSondage): CorpsReponse<"listerSondages", 200>["elements"][number] {
  return { id: sondage.id, question: sondage.question, statut, votants };
}

/** Lignes 71 et 72 : le vote, avec de quoi le changer et voir les résultats. */
export function presenterVote(vote: Vote, resultatsVisibles: boolean): CorpsReponse<"voter", 201> {
  const chemin = cheminSondage(vote.sondageId);
  return {
    sondageId: vote.sondageId,
    optionId: vote.optionId,
    voteLe: vote.voteLe.toISOString(),
    liens: {
      changerVote: { href: `${chemin}/votes/moi`, methode: "PUT" },
      ...(resultatsVisibles ? { resultats: { href: `${chemin}/resultats` } } : {}),
    },
  };
}

export function presenterResultats(resultats: Resultats): CorpsReponse<"lireResultats", 200> {
  return { ...resultats, options: resultats.options.map((option) => ({ ...option })) };
}

export function presenterCloture(cloture: Cloture): CorpsReponse<"cloreSondage", 201> {
  return {
    sondageId: cloture.sondageId,
    clotureLe: cloture.clotureLe.toISOString(),
    votants: cloture.votants,
  };
}
