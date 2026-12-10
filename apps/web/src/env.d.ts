/// <reference types="vite/client" />

// Pour ESLint et les fichiers .ts : vue-tsc, lui, lit les composants eux-mêmes.
declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const composant: DefineComponent;
  export default composant;
}
