/**
 * Préfixes des identifiants (TypeID) : le préfixe dit de quelle ressource il
 * s'agit, la partie aléatoire le rend non devinable (OWASP API1).
 */
export const PREFIXES_ID = {
  compte: "u",
  invite: "i",
  session: "se",
  partage: "pa",
} as const;

export type TypeIdentifiant = keyof typeof PREFIXES_ID;

export type IdCompte = `u_${string}`;
export type IdInvite = `i_${string}`;
export type IdSession = `se_${string}`;
export type IdPartage = `pa_${string}`;

export interface Identifiants {
  readonly compte: IdCompte;
  readonly invite: IdInvite;
  readonly session: IdSession;
  readonly partage: IdPartage;
}
