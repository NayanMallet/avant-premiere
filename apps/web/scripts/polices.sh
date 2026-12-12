#!/bin/sh
# Télécharge Satoshi et Clash Display (Indian Type Foundry, licence ITF Free Font
# License de Fontshare) dans public/polices/, d'où l'application les sert
# elle-même : le navigateur des visiteurs ne contacte plus Fontshare (ADR 0033).
#
# La licence permet de servir les polices depuis notre propre site, pas de
# redistribuer les fichiers : le dépôt étant public, ils n'y sont pas versionnés
# (public/polices/ est ignoré par git) et chaque poste ou build les récupère.
#
# Sans les fichiers, le texte s'affiche en police système : en développement un
# échec ne fait qu'avertir ; POLICES_OBLIGATOIRES=1 (image Docker) le rend bloquant.
# Compatible BusyBox (image node:alpine) : wget si curl manque, unzip -l puis -p.
set -eu

ici="$(cd "$(dirname "$0")" && pwd)"
dossier="$ici/../public/polices"
mkdir -p "$dossier"

echec() {
  echo "polices : $1 ; le texte restera en police système." >&2
  if [ "${POLICES_OBLIGATOIRES:-}" = 1 ]; then exit 1; fi
  exit 0
}

telecharger() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --max-time 120 -o "$2" "$1"
  else
    wget -q -T 120 -O "$2" "$1"
  fi
}

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# slug Fontshare, puis fichier variable (toutes les graisses en un seul fichier).
for police in "satoshi Satoshi-Variable.woff2" "clash-display ClashDisplay-Variable.woff2"; do
  slug="${police% *}"
  fichier="${police#* }"
  cible="$dossier/$fichier"
  [ -s "$cible" ] && continue

  telecharger "https://api.fontshare.com/v2/fonts/download/$slug" "$tmp/$slug.zip" ||
    echec "téléchargement de $slug impossible"
  chemin="$(unzip -l "$tmp/$slug.zip" | awk '{ print $NF }' | grep "/WEB/fonts/$fichier\$" | head -n 1)" ||
    true
  [ -n "$chemin" ] || echec "$fichier absent de l'archive $slug"
  unzip -p "$tmp/$slug.zip" "$chemin" >"$tmp/$fichier"
  # Un vrai WOFF2 commence par la signature « wOF2 ».
  [ "$(head -c 4 "$tmp/$fichier")" = "wOF2" ] || echec "$fichier n'est pas un WOFF2"
  mv "$tmp/$fichier" "$cible"
  echo "polices : $fichier installée dans apps/web/public/polices"
done
