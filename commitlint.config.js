/**
 * Conventional Commits, description en français.
 * Exemple : feat(sondages): refuser un second vote (R1)
 * @type {import("@commitlint/types").UserConfig}
 */
const config = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Les descriptions françaises commencent souvent par un nom propre ou un sigle.
    "subject-case": [0],
    "body-max-line-length": [2, "always", 100],
    "scope-enum": [
      2,
      "always",
      [
        "api",
        "worker",
        "web",
        "core",
        "infra",
        "contrat",
        "tooling",
        "deploy",
        "ci",
        "deps",
        "docs",
        "adr",
        "comptes",
        "invites",
        "artistes",
        "sons",
        "versions",
        "projets",
        "partages",
        "ecoutes",
        "commentaires",
        "sondages",
        "statistiques",
        "supervision",
      ],
    ],
  },
};

export default config;
