import { definirConfigVitest } from "@avant-premiere/tooling/vitest";

/** Tests unitaires : les services, sans base de données. */
export default definirConfigVitest({ seuil: 80, inclure: ["src/services/**/*.ts"] });
