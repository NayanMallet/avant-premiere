/** Adaptateurs d'infrastructure : ce que les racines de composition assemblent. */
export { connecterBase, migrer } from "./base/client.js";
export { sansParametresSql } from "./base/erreurs-pg.js";
export type { Base, ConnexionBase, OptionsBase } from "./base/client.js";
export { depotsDrizzle, UniteDeTravailDrizzle } from "./depots/unite-de-travail.js";
export { adressesWeb } from "./services/adresses-web.js";
export { ArchiveurZip } from "./services/archiveur-zip.js";
export {
  AnalyseurFfprobe,
  OutilAudioIntrouvable,
  TraitementFfmpeg,
  verifierOutilsAudio,
} from "./services/audio-ffmpeg.js";
export { ChiffreurAesGcm } from "./services/chiffreur-jetons.js";
export { ReceptionSurDisque } from "./services/fichiers-temporaires.js";
export { fileDeTachesPgBoss, REGLAGES_FILES } from "./services/file-pg-boss.js";
export type { FilePgBoss } from "./services/file-pg-boss.js";
export { HacheurArgon2 } from "./services/hacheur-argon2.js";
export { HorlogeSysteme } from "./services/horloge.js";
export { IdentifiantsTypeId } from "./services/identifiants.js";
export { JetonsCrypto } from "./services/jetons.js";
export { MessagerieSmtp } from "./services/messagerie-smtp.js";
export type { OptionsSmtp } from "./services/messagerie-smtp.js";
export { StockageS3 } from "./services/stockage-s3.js";
export type { OptionsStockage } from "./services/stockage-s3.js";
