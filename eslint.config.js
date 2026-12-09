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
];
