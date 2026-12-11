/** API publique de la fonctionnalité « artistes » (écran 11) : les pages n'importent que d'ici. */
export { useArtiste, useSonsArtiste } from "./api/requetes";
export { default as ModifierProfil } from "./components/ModifierProfil.vue";
export { default as PageArtiste } from "./components/PageArtiste.vue";
export type { PointDeVue } from "./types";
