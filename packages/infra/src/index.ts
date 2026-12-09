/** Adaptateurs d'infrastructure : ce que les racines de composition assemblent. */
export { connecterBase, migrer } from "./base/client.js";
export type { Base, ConnexionBase, OptionsBase } from "./base/client.js";
export { depotsDrizzle, UniteDeTravailDrizzle } from "./depots/unite-de-travail.js";
