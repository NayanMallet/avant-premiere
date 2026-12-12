/**
 * Erreurs métier : une classe par type (slug) de l'onglet « Erreurs » du contrat.
 *
 * Le domaine ne connaît pas HTTP : le statut et le titre de chaque slug sont
 * attribués par un convertisseur unique, dans l'adaptateur HTTP de l'API.
 * Une erreur porte seulement les données utiles au champ `detail`.
 */
export abstract class ErreurMetier extends Error {
  /** Dernier segment de `https://api.avant-premiere.example/problemes/<slug>`. */
  abstract readonly slug: string;

  constructor(detail: string) {
    super(detail);
    this.name = new.target.name;
  }
}

export class NonAuthentifie extends ErreurMetier {
  readonly slug = "non-authentifie";

  constructor() {
    super("Connecte-toi pour continuer.");
  }
}

/** Même message que l'e-mail soit inconnu ou le mot de passe faux (OWASP API2). */
export class IdentifiantsInvalides extends ErreurMetier {
  readonly slug = "identifiants-invalides";

  constructor() {
    super("L'adresse e-mail ou le mot de passe est incorrect.");
  }
}

/** Ligne 8 : l'ancien mot de passe ne correspond pas (pas d'indice sur le compte). */
export class MotDePasseIncorrect extends ErreurMetier {
  readonly slug = "mot-de-passe-incorrect";

  constructor() {
    super("Le mot de passe actuel ne correspond pas.");
  }
}

/** R17 : il faut écrire « SUPPRIMER ». */
export class ConfirmationInvalide extends ErreurMetier {
  readonly slug = "confirmation-invalide";

  constructor() {
    super("Écris SUPPRIMER pour confirmer.");
  }
}

/** R17 : une suppression est déjà programmée. */
export class SuppressionDejaDemandee extends ErreurMetier {
  readonly slug = "suppression-deja-demandee";

  constructor() {
    super("La suppression de ce compte est déjà programmée.");
  }
}

/** Ligne 17 : un export est déjà en préparation. */
export class ExportEnCours extends ErreurMetier {
  readonly slug = "export-en-cours";

  constructor() {
    super("Un export est déjà en préparation.");
  }
}

export class AnonymatNonAutorise extends ErreurMetier {
  readonly slug = "anonymat-non-autorise";

  constructor() {
    super("Ce partage demande d'apparaître sous ton prénom.");
  }
}

/** Inconnue, ou privée sans accès : on ne révèle jamais son existence (404, jamais 403). */
export class RessourceIntrouvable extends ErreurMetier {
  readonly slug = "ressource-introuvable";

  constructor() {
    super("Cette ressource n'existe pas ou n'est pas accessible.");
  }
}

export class PartageInconnu extends ErreurMetier {
  readonly slug = "partage-inconnu";

  constructor() {
    super("Ce lien ne correspond à aucun partage.");
  }
}

export class EmailDejaUtilise extends ErreurMetier {
  readonly slug = "email-deja-utilise";

  constructor() {
    super("Un compte existe déjà avec cette adresse e-mail.");
  }
}

/**
 * Lien de partage indisponible (R10) : seule l'identité publique de l'artiste
 * est révélée, jamais le titre du son.
 */
export abstract class PartageIndisponible extends ErreurMetier {
  constructor(
    detail: string,
    readonly nomScene: string,
  ) {
    super(detail);
  }
}

export class PartageExpire extends PartageIndisponible {
  readonly slug = "partage-expire";

  constructor(nomScene: string) {
    super(`Ce lien de ${nomScene} a expiré.`, nomScene);
  }
}

export class PartageRevoque extends PartageIndisponible {
  readonly slug = "partage-revoque";

  constructor(nomScene: string) {
    super(`${nomScene} a désactivé ce lien.`, nomScene);
  }
}

export class EcoutesMaxAtteint extends PartageIndisponible {
  readonly slug = "ecoutes-max-atteint";

  constructor(nomScene: string) {
    super(`Ce lien de ${nomScene} a servi toutes ses écoutes.`, nomScene);
  }
}

/** Une limite métier atteinte (OWASP API6) : 429, réessayer plus tard. */
export class TropDeRequetes extends ErreurMetier {
  readonly slug = "trop-de-requetes";

  constructor(
    detail: string,
    readonly reessaiDansSecondes: number,
  ) {
    super(detail);
  }
}

/** R18 : un lien de connexion périmé ou déjà utilisé. */
export class LienExpire extends ErreurMetier {
  readonly slug = "lien-expire";

  constructor() {
    super("Ce lien a expiré ou a déjà servi. Demande-en un nouveau.");
  }
}

/** Un champ fautif, désigné par un pointeur JSON (RFC 6901) relatif au corps. */
export interface ErreurDeChamp {
  readonly pointeur: string;
  readonly detail: string;
}

/**
 * Valeurs refusées par le domaine. Les schémas du contrat en arrêtent la plupart
 * avant ; celles-ci viennent des règles qu'un schéma ne peut pas exprimer.
 */
export class ValeursInvalides extends ErreurMetier {
  readonly slug = "valeurs-invalides";

  constructor(readonly erreurs: readonly ErreurDeChamp[]) {
    super(erreurs.map((erreur) => erreur.detail).join(" "));
  }

  static surChamp(pointeur: string, detail: string): ValeursInvalides {
    return new ValeursInvalides([{ pointeur, detail }]);
  }
}

/** Une ressource visible, mais une action réservée (rôle ou propriété : OWASP API5). */
export class AccesRefuse extends ErreurMetier {
  readonly slug = "acces-refuse";

  constructor(detail = "Cette action ne t'est pas permise.") {
    super(detail);
  }
}

/** Une adresse de page (slug) déjà prise par une autre ressource. */
export class AdresseDejaPrise extends ErreurMetier {
  readonly slug = "adresse-deja-prise";

  constructor(adresse: string) {
    super(`L'adresse « ${adresse} » est déjà prise.`);
  }
}

/** Un paramètre de requête (filtre, tri, pagination) refusé. */
export class FiltreInvalide extends ErreurMetier {
  readonly slug = "filtre-invalide";
}

/** Rendre public ou partager un son dont l'audio n'est pas encore prêt. */
export class SonPasPret extends ErreurMetier {
  readonly slug = "son-pas-pret";

  constructor() {
    super("Ce son est encore en traitement : attends que sa version principale soit prête.");
  }
}

/** R7 : le fichier d'une version déjà écoutée ne se remplace pas. */
export class AudioDejaEcoute extends ErreurMetier {
  readonly slug = "audio-deja-ecoute";

  constructor() {
    super("Cette version a déjà été écoutée : ajoute plutôt une nouvelle version.");
  }
}

/** Un son garde toujours au moins une version. */
export class DerniereVersion extends ErreurMetier {
  readonly slug = "derniere-version";

  constructor() {
    super("C'est la seule version de ce son : supprime plutôt le son.");
  }
}

export class VersionPrincipale extends ErreurMetier {
  readonly slug = "version-principale";

  constructor() {
    super("C'est la version principale : choisis-en une autre avant de la supprimer.");
  }
}

export class FichierTropLourd extends ErreurMetier {
  readonly slug = "fichier-trop-lourd";

  constructor(readonly tailleMaxOctets: number) {
    super(`Le fichier dépasse ${String(Math.round(tailleMaxOctets / (1024 * 1024)))} Mo.`);
  }
}

export class FormatAudioNonSupporte extends ErreurMetier {
  readonly slug = "format-audio-non-supporte";

  constructor() {
    super("Envoie un fichier WAV, MP3, FLAC ou AIFF.");
  }
}

export class FormatImageNonSupporte extends ErreurMetier {
  readonly slug = "format-image-non-supporte";

  constructor() {
    super("Envoie une image JPEG ou PNG.");
  }
}

/** R5 : les versions d'un son ont la même durée, à une seconde près. */
export class DureeIncompatible extends ErreurMetier {
  readonly slug = "duree-incompatible";

  constructor(
    readonly dureeMs: number,
    readonly dureeAttendueMs: number,
  ) {
    super(
      `Ce fichier dure ${formaterDuree(dureeMs)}, la version principale ${formaterDuree(dureeAttendueMs)} : ` +
        "les versions d'un son doivent avoir la même durée, à une seconde près.",
    );
  }
}

const MS_PAR_SECONDE = 1000;
const SECONDES_PAR_MINUTE = 60;

/** 192 400 ms → « 3:12 ». */
export function formaterDuree(dureeMs: number): string {
  const secondes = Math.floor(dureeMs / MS_PAR_SECONDE);
  const minutes = Math.floor(secondes / SECONDES_PAR_MINUTE);
  const reste = secondes % SECONDES_PAR_MINUTE;
  return `${String(minutes)}:${String(reste).padStart(2, "0")}`;
}

/** Contrat, ligne 58 : une révocation ne se rejoue pas. */
export class PartageDejaRevoque extends ErreurMetier {
  readonly slug = "partage-deja-revoque";

  constructor() {
    super("Ce lien est déjà désactivé.");
  }
}

/** R16 : on ne demande un nouveau lien que pour un lien qui ne donne plus accès. */
export class PartageEncoreValide extends ErreurMetier {
  readonly slug = "partage-encore-valide";

  constructor() {
    super("Ce lien fonctionne encore : ouvre-le pour écouter.");
  }
}

/** R13 : un segment déjà reçu, renvoyé avec un autre contenu. */
export class SegmentDifferent extends ErreurMetier {
  readonly slug = "segment-different";

  constructor(readonly numero: number) {
    super(`Le segment ${String(numero)} a déjà été reçu avec un autre contenu.`);
  }
}

/** R14 : une position ou un passage hors de la durée du son. */
export class PositionHorsDuree extends ErreurMetier {
  readonly slug = "position-hors-duree";

  constructor(readonly dureeMs: number) {
    super(`Cette position tombe hors du son, qui dure ${formaterDuree(dureeMs)}.`);
  }
}

/** Une version qui n'appartient pas au son écouté, ou pas encore prête. */
export class VersionInconnue extends ErreurMetier {
  readonly slug = "version-inconnue";

  constructor() {
    super("Cette version n'existe pas pour ce son.");
  }
}

/** R15 : le partage, ou le son, n'accepte pas de commentaires. */
export class CommentairesDesactives extends ErreurMetier {
  readonly slug = "commentaires-desactives";

  constructor() {
    super("Les commentaires sont désactivés pour ce son.");
  }
}

/** R1 : un seul vote par personne et par sondage ; il se change, il ne s'ajoute pas. */
export class DejaVote extends ErreurMetier {
  readonly slug = "deja-vote";

  constructor() {
    super("Tu as déjà voté : tu peux changer ton vote.");
  }
}

/** R2 : un sondage clos n'accepte plus de vote ni de changement. */
export class SondageClos extends ErreurMetier {
  readonly slug = "sondage-clos";

  constructor() {
    super("Ce sondage est clos : il n'accepte plus de vote.");
  }
}

export class SondageDejaClos extends ErreurMetier {
  readonly slug = "sondage-deja-clos";

  constructor() {
    super("Ce sondage est déjà clos.");
  }
}

/** Une option qui n'appartient pas au sondage. */
export class OptionInconnue extends ErreurMetier {
  readonly slug = "option-inconnue";

  constructor() {
    super("Cette option ne fait pas partie du sondage.");
  }
}

/** R3 : les résultats « après vote » ne se voient qu'une fois son propre vote donné. */
export class ResultatsNonVisibles extends ErreurMetier {
  readonly slug = "resultats-non-visibles";

  constructor() {
    super("Vote d'abord : les résultats s'affichent ensuite.");
  }
}

/** R8 : la tracklist validée est verrouillée. */
export class ProjetValide extends ErreurMetier {
  readonly slug = "projet-valide";

  constructor() {
    super("La tracklist est validée : déverrouille-la avant de la modifier.");
  }
}

export class ProjetDejaValide extends ErreurMetier {
  readonly slug = "projet-deja-valide";

  constructor() {
    super("Cette tracklist est déjà validée.");
  }
}

/** Ligne 50 : un son qui n'est pas à l'artiste (ou qui n'existe pas) ne rejoint pas son projet. */
export class SonInconnu extends ErreurMetier {
  readonly slug = "son-inconnu";

  constructor() {
    super("Un des sons de la liste ne fait pas partie de ta bibliothèque.");
  }
}

export class AucunSonRetenu extends ErreurMetier {
  readonly slug = "aucun-son-retenu";

  constructor() {
    super("Retiens au moins un son avant de valider la tracklist.");
  }
}
