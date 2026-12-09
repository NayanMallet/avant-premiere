declare const marque: unique symbol;

/**
 * Type « marqué » : une chaîne qui n'a ce type qu'après être passée par la
 * fabrique de son objet valeur, donc validée.
 */
export type Marque<T, Nom extends string> = T & { readonly [marque]: Nom };
