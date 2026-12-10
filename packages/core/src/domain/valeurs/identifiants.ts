/**
 * Préfixes des identifiants (TypeID) : le préfixe dit de quelle ressource il
 * s'agit, la partie aléatoire le rend non devinable (OWASP API1).
 */
export const PREFIXES_ID = {
  compte: "u",
  invite: "i",
  session: "se",
  partage: "pa",
  demande: "d",
  son: "so",
  version: "v",
  projet: "p",
  ecoute: "e",
  commentaire: "c",
  sondage: "sd",
  option: "o",
  export: "x",
} as const;

export type TypeIdentifiant = keyof typeof PREFIXES_ID;

export type IdCompte = `u_${string}`;
export type IdInvite = `i_${string}`;
export type IdSession = `se_${string}`;
export type IdPartage = `pa_${string}`;
export type IdDemande = `d_${string}`;
export type IdSon = `so_${string}`;
export type IdVersion = `v_${string}`;
export type IdProjet = `p_${string}`;
export type IdEcoute = `e_${string}`;
export type IdCommentaire = `c_${string}`;
export type IdSondage = `sd_${string}`;
export type IdOption = `o_${string}`;
export type IdExport = `x_${string}`;

export interface Identifiants {
  readonly compte: IdCompte;
  readonly invite: IdInvite;
  readonly session: IdSession;
  readonly partage: IdPartage;
  readonly demande: IdDemande;
  readonly son: IdSon;
  readonly version: IdVersion;
  readonly projet: IdProjet;
  readonly ecoute: IdEcoute;
  readonly commentaire: IdCommentaire;
  readonly sondage: IdSondage;
  readonly option: IdOption;
  readonly export: IdExport;
}
