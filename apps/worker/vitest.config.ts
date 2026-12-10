import { definirConfigVitest } from "@avant-premiere/tooling/vitest";

export default definirConfigVitest({
  seuil: 80,
  // Point d'entrée et racine de composition : du câblage, couvert par le compose.
  exclure: ["src/worker.ts", "src/composition.ts"],
});
