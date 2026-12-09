/**
 * Vérifie qu'un chemin ne contient que des ressources : segments en minuscules
 * (kebab-case), noms au pluriel ou singletons assumés par la grille de relecture,
 * et jamais de verbe d'action.
 */

/** Singletons assumés (onglet « Relecture », ligne 1) et sous-ressources uniques. */
const SINGLETONS = new Set([
  "moi",
  "audio",
  "pochette",
  "photo",
  "banniere",
  "validation",
  "classement",
  "comparaison",
  "revocation",
  "cloture",
  "suppression",
  "courante",
  "mot-de-passe",
  "email",
  "stockage",
  "bibliotheque",
  "sante",
  "pret",
  "ordre-versions",
  "double-authentification",
  "telechargement",
  "preferences-notifications",
]);

/** Verbes interdits dans une URI : une action métier est une ressource. */
const VERBES =
  /^(creer|ajouter|supprimer|annuler|valider|modifier|changer|voter|envoyer|lister|get|set|create|update|delete|add|remove)(-|$)/;

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PARAMETRE = /^\{[a-z][a-zA-Z]*\}$/;

/**
 * En français, le nom principal vient en tête : « confirmations-email »,
 * « soirees-ecoute ». C'est lui qui porte le pluriel.
 * @param {string} segment
 */
function estPluriel(segment) {
  const tete = segment.split("-")[0] ?? "";
  return tete.endsWith("s") || tete.endsWith("x");
}

/**
 * @param {string} chemin
 * @returns {{ message: string }[]}
 */
export default function cheminsRessources(chemin) {
  const erreurs = [];
  for (const segment of chemin.split("/").filter(Boolean)) {
    if (PARAMETRE.test(segment)) continue;
    if (!KEBAB.test(segment)) {
      erreurs.push({ message: `${chemin} : « ${segment} » n'est pas en minuscules kebab-case.` });
    } else if (VERBES.test(segment)) {
      erreurs.push({
        message: `${chemin} : « ${segment} » est un verbe ; l'action doit être une ressource.`,
      });
    } else if (!estPluriel(segment) && !SINGLETONS.has(segment)) {
      erreurs.push({
        message: `${chemin} : « ${segment} » n'est ni au pluriel ni un singleton assumé.`,
      });
    }
  }
  return erreurs;
}
