#!/usr/bin/env sh
# Fuzzing du contrat (M7, ADR 0029). L'API doit tourner avec
# API_LIMITES_DEBIT=fuzzing ; Schemathesis est installé à part (pip).
#   FUZZ_URL      adresse de l'API (http://localhost:3000/v1 par défaut)
#   FUZZ_ORIGINE  origine autorisée (http://localhost:5173 par défaut)
#   FUZZ_EXEMPLES exemples par opération (25 par défaut)
set -eu
ICI=$(cd "$(dirname "$0")" && pwd)
URL=${FUZZ_URL:-http://localhost:3000/v1}
export FUZZ_ORIGINE=${FUZZ_ORIGINE:-http://localhost:5173}
COOKIES=$(mktemp)
trap 'rm -f "$COOKIES"' EXIT

# Un artiste neuf, connecté : sa session sert à toute la campagne.
EMAIL="fuzz-$(date +%s)-$$@example.com"
SECRET="une phrase de passe solide"
envoyer() {
  curl -fsS -b "$COOKIES" -c "$COOKIES" -H "Origin: $FUZZ_ORIGINE" \
    -H "Content-Type: application/json" -d "$2" "$URL/$1"
}
# Le premier "id" d'un objet JSON, ou la valeur d'une autre clé.
extraire() { sed -n "s/^[^{]*{\"$1\":\"\([^\"]*\)\".*/\1/p"; }
envoyer comptes >/dev/null "{\"email\":\"$EMAIL\",\"prenom\":\"Fuzz\",\"role\":\"artiste\",\"motDePasse\":\"$SECRET\"}"
envoyer sessions >/dev/null "{\"email\":\"$EMAIL\",\"motDePasse\":\"$SECRET\"}"
FUZZ_SESSION=$(awk '$6 == "session" { print $7 }' "$COOKIES")
export FUZZ_SESSION
[ -n "$FUZZ_SESSION" ] || { echo "Pas de session : l'inscription a échoué." >&2; exit 1; }

# La graine : un son (et sa version principale), un projet, le slug de l'artiste.
SON=$(envoyer sons '{"titre":"Graine du fuzzing","visibilite":"privee"}')
FUZZ_SON=$(printf '%s' "$SON" | extraire id)
FUZZ_VERSION=$(printf '%s' "$SON" | sed -n 's/.*"versionPrincipale":{"id":"\([^"]*\)".*/\1/p')
FUZZ_PROJET=$(envoyer projets '{"titre":"Projet du fuzzing","type":"ep"}' | extraire id)
FUZZ_SLUG=$(curl -fsS -b "$COOKIES" -H "Origin: $FUZZ_ORIGINE" "$URL/comptes/moi" |
  sed -n 's/.*"artiste":{"slug":"\([^"]*\)".*/\1/p')
export FUZZ_SON FUZZ_VERSION FUZZ_PROJET FUZZ_SLUG
for valeur in "$FUZZ_SON" "$FUZZ_VERSION" "$FUZZ_PROJET" "$FUZZ_SLUG"; do
  [ -n "$valeur" ] || { echo "La graine du fuzzing est incomplète." >&2; exit 1; }
done

# Les corps audio n'ont pas de sérialiseur par défaut : voir hooks.py.
# Schemathesis cherche le module de hooks depuis le dossier courant : un
# PYTHONPATH ne suffit pas quand il est installé par pipx (CI).
RAPPORTS=${FUZZ_RAPPORTS:-$ICI/rapports}
case $RAPPORTS in /*) ;; *) RAPPORTS="$PWD/$RAPPORTS" ;; esac
export PYTHONPATH="$ICI${PYTHONPATH:+:$PYTHONPATH}" SCHEMATHESIS_HOOKS=hooks
cd "$ICI"
exec st --config-file "$ICI/schemathesis.toml" run "$ICI/../../packages/contract/dist/openapi.yaml" \
  --url "$URL" \
  --checks all \
  --exclude-checks ignored_auth \
  --phases examples,coverage,fuzzing \
  --max-examples "${FUZZ_EXEMPLES:-25}" \
  --workers 4 \
  --report junit --report-dir "$RAPPORTS" \
  "$@"
