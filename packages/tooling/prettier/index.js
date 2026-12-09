/**
 * Configuration Prettier partagée. Prettier est le seul responsable du
 * formatage : ESLint ne contient aucune règle de style (eslint-config-prettier).
 * @type {import("prettier").Config}
 */
const config = {
  printWidth: 100,
  singleQuote: false,
  semi: true,
  trailingComma: "all",
  arrowParens: "always",
  endOfLine: "lf",
  overrides: [
    { files: ["*.yaml", "*.yml"], options: { singleQuote: false } },
    { files: ["*.md"], options: { proseWrap: "preserve" } },
  ],
};

export default config;
