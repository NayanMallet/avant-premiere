import { z } from "zod";

/**
 * Règles de saisie des écrans 15 et 15 bis. Elles reprennent les bornes du
 * contrat (MotDePasse, Prenom, Email) pour prévenir avant l'envoi ; l'API
 * reste juge et ses erreurs s'affichent sur les mêmes champs.
 */
export const MOT_DE_PASSE_MIN = 12;
const MOT_DE_PASSE_MAX = 128;
const NOM_MAX = 50;

const email = z
  .string()
  .trim()
  .min(1, "Indique ton adresse e-mail.")
  .pipe(z.email("Adresse invalide, par exemple prenom@exemple.fr."));

export const schemaConnexion = z.object({
  email,
  motDePasse: z.string().min(1, "Indique ton mot de passe."),
});

export const schemaLienConnexion = z.object({ email });

export const schemaInscription = z.object({
  nom: z
    .string()
    .trim()
    .min(1, "Indique ton nom d'artiste.")
    .max(NOM_MAX, `${String(NOM_MAX)} caractères au plus.`),
  email,
  motDePasse: z
    .string()
    .min(MOT_DE_PASSE_MIN, `${String(MOT_DE_PASSE_MIN)} caractères minimum.`)
    .max(MOT_DE_PASSE_MAX, `${String(MOT_DE_PASSE_MAX)} caractères au plus.`),
  cgu: z.literal(true, "Accepte les conditions pour créer ton compte."),
});

export type Inscription = z.output<typeof schemaInscription>;
