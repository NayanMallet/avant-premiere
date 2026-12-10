/** API publique de la fonctionnalité « compte » : les pages n'importent que d'ici. */
export {
  compteConnecte,
  useDeconnexion,
  useMonCompte,
  useUtiliserLienConnexion,
} from "./api/requetes";
export { default as PanneauConnexion } from "./components/PanneauConnexion.vue";
export type { VueConnexion } from "./types";
