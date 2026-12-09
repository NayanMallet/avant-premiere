/**
 * Au pre-commit, on ne vérifie que les fichiers indexés : rapide, et l'erreur
 * est corrigée avant d'entrer dans l'historique. La CI refait tout.
 * @type {import("lint-staged").Configuration}
 */
const config = {
  "*.{js,ts,vue}": ["eslint --cache --max-warnings=0 --fix", "prettier --write"],
  "*.{json,md,yaml,yml,css,html}": "prettier --write",
};

export default config;
