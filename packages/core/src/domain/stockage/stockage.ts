/** Ligne 15 : la jauge des écrans 7 et 12, sur 5 Go par artiste (maquette, écran 12). */
export const LIMITE_STOCKAGE_OCTETS = 5 * 1024 ** 3;

export interface ObjetMesure {
  readonly cle: string;
  readonly octets: number;
}

export interface UtilisationStockage {
  readonly utiliseOctets: number;
  readonly limiteOctets: number;
  readonly detail: {
    readonly originaux: number;
    readonly versions: number;
    readonly pochettes: number;
  };
}

/**
 * Range chaque objet par sa clé (clesStockage) : le fichier importé est un
 * original ; la copie d'écoute et la forme d'onde comptent pour les versions ;
 * le reste (pochettes de son ou de projet) pour les pochettes.
 */
export function mesurerStockage(objets: readonly ObjetMesure[]): UtilisationStockage {
  const detail = { originaux: 0, versions: 0, pochettes: 0 };
  for (const { cle, octets } of objets) {
    if (cle.endsWith("/original")) detail.originaux += octets;
    else if (cle.endsWith("/pochette")) detail.pochettes += octets;
    else detail.versions += octets;
  }
  return {
    utiliseOctets: detail.originaux + detail.versions + detail.pochettes,
    limiteOctets: LIMITE_STOCKAGE_OCTETS,
    detail,
  };
}
