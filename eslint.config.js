import { definirConfigEslint } from "@avant-premiere/tooling/eslint";

export default [
  ...definirConfigEslint({ tsconfigRootDir: import.meta.dirname }),
  {
    // ADR 0002 : le cœur métier est du TypeScript pur. Seuls les imports relatifs
    // sont permis (ni module Node.js, ni paquet externe) ; dependency-cruiser le
    // vérifie aussi, ESLint le signale dès l'éditeur.
    files: ["packages/core/src/**/*.ts"],
    ignores: ["**/*.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: String.raw`^[^.]`,
              message: "packages/core ne dépend de rien : passer par un port (ADR 0002).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/web/**/*.{ts,vue}"],
    // L'alias `@/` désigne apps/web/src : c'est un import interne, rangé après les paquets.
    settings: { "import-x/internal-regex": "^@/" },
  },
  {
    // Primitives shadcn-vue (Button, Input, Label…) : leur nom court est la convention
    // de la bibliothèque, partagée par toute la documentation.
    files: ["apps/web/src/shared/ui/**/*.vue"],
    rules: { "vue/multi-word-component-names": "off" },
  },
  {
    // ChampFormulaire relie l'étiquette et le contrôle par un id passé en prop de slot :
    // l'analyse statique ne le voit pas. Chaque formulaire est testé par getByLabelText,
    // qui échoue si un contrôle n'a pas d'étiquette associée.
    files: ["apps/web/src/features/**/*.vue"],
    rules: { "vuejs-accessibility/form-control-has-label": "off" },
  },
  {
    // Composables TanStack Query : le type de retour est déduit du contrat OpenAPI par
    // openapi-fetch ; l'écrire à la main dupliquerait des génériques sans rien vérifier
    // de plus (vue-tsc contrôle les appelants).
    files: ["apps/web/src/features/*/api/**/*.ts"],
    rules: { "@typescript-eslint/explicit-module-boundary-types": "off" },
  },
];
