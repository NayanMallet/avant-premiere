import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import { importX } from "eslint-plugin-import-x";
import unicorn from "eslint-plugin-unicorn";
import globals from "globals";
import tseslint from "typescript-eslint";

/** Fichiers produits par des outils : jamais analysés. */
const IGNORES = [
  "**/dist/**",
  "**/coverage/**",
  "**/generated/**",
  "**/node_modules/**",
  "**/.turbo/**",
];

/**
 * Seuils de complexité volontairement modérés : au-delà, la fonction doit être
 * découpée (un cas d'usage par fichier, des fonctions pures dans le domaine).
 */
const COMPLEXITE = {
  complexity: ["error", 10],
  "max-depth": ["error", 3],
  "max-params": ["error", 4],
  "max-lines-per-function": ["error", { max: 80, skipBlankLines: true, skipComments: true }],
};

/**
 * Configuration ESLint partagée (flat config).
 *
 * - typescript-eslint en `strictTypeChecked` + `stylisticTypeChecked` ;
 * - import-x : ordre des imports et absence de cycle ;
 * - unicorn : une sélection de règles utiles, pas le preset complet, trop opiniâtre ;
 * - eslint-config-prettier en dernier : le formatage appartient à Prettier.
 *
 * Les presets Vue (eslint-plugin-vue, eslint-plugin-vuejs-accessibility) seront
 * ajoutés ici avec l'application web.
 *
 * @param {{ tsconfigRootDir: string }} options
 */
export function definirConfigEslint({ tsconfigRootDir }) {
  return defineConfig(
    globalIgnores(IGNORES),
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        globals: { ...globals.node },
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      linterOptions: { reportUnusedDisableDirectives: "error" },
    },
    {
      plugins: { "import-x": importX, unicorn },
      rules: {
        ...COMPLEXITE,
        eqeqeq: ["error", "always"],
        "no-console": "error",
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/explicit-module-boundary-types": "error",
        "@typescript-eslint/switch-exhaustiveness-check": "error",
        "import-x/no-cycle": "error",
        "import-x/no-duplicates": "error",
        "import-x/no-self-import": "error",
        "import-x/order": [
          "error",
          {
            groups: ["builtin", "external", "internal", "parent", "sibling", "index", "type"],
            "newlines-between": "always",
            alphabetize: { order: "asc", caseInsensitive: true },
          },
        ],
        "unicorn/filename-case": ["error", { case: "kebabCase" }],
        "unicorn/no-for-each": "error",
        "unicorn/no-useless-undefined": "error",
        "unicorn/prefer-node-protocol": "error",
        "unicorn/prefer-string-replace-all": "error",
        "unicorn/prefer-structured-clone": "error",
        "unicorn/throw-new-error": "error",
      },
    },
    {
      files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
      extends: [tseslint.configs.disableTypeChecked],
      // Fichiers de configuration en JavaScript : typés par JSDoc, pas par le compilateur.
      rules: { "@typescript-eslint/explicit-module-boundary-types": "off" },
    },
    {
      files: ["**/*.test.ts"],
      rules: { "max-lines-per-function": "off" },
    },
    prettier,
  );
}
