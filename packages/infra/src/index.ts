/** Adaptateurs d'infrastructure : ce que les racines de composition assemblent. */
export { connecterBase, migrer } from "./base/client.js";
export type { Base, ConnexionBase, OptionsBase } from "./base/client.js";
export { depotsDrizzle, UniteDeTravailDrizzle } from "./depots/unite-de-travail.js";
export { adressesWeb } from "./services/adresses-web.js";
export { HacheurArgon2 } from "./services/hacheur-argon2.js";
export { HorlogeSysteme } from "./services/horloge.js";
export { IdentifiantsTypeId } from "./services/identifiants.js";
export { JetonsCrypto } from "./services/jetons.js";
export { MessagerieSmtp } from "./services/messagerie-smtp.js";
export type { OptionsSmtp } from "./services/messagerie-smtp.js";
