import { definirConfigVitest } from "@avant-premiere/tooling/vitest";

export default definirConfigVitest({
  seuil: 80,
  // Points d'entrée et racine de composition : du câblage, couvert par les tests de bout en bout.
  exclure: ["src/serveur.ts", "src/migrer.ts", "src/composition.ts"],
});
