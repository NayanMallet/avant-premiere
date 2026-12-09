import { definirConfigVitest } from "@avant-premiere/tooling/vitest";

export default definirConfigVitest({ seuil: 90, inclure: ["spectral/fonctions/**/*.js"] });
