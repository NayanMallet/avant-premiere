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
