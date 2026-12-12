# 0034. Les polices servies par l'application, téléchargées au build

- Statut : accepté
- Date : 2026-12-12
- Décideurs : Nayan
- Remplace la partie « polices » de [0033](0033-identite-visuelle-logos-et-polices.md)

## Contexte et problème

L'ADR 0033 chargeait Satoshi et Clash Display depuis Fontshare : chaque
visiteur transmettait son adresse IP et son User-Agent à un tiers (registre
RGPD). Nayan préfère que rien ne parte ailleurs. Il faut donc servir les
polices nous-mêmes, dans le respect de leur licence (ITF Free Font License,
Indian Type Foundry).

Ce que dit la licence, d'après l'archive officielle et les résumés publiés :
l'archive de chaque police fournit un dossier `WEB/` (woff2, woff, ttf et une
feuille CSS) prévu pour être servi depuis son propre site ; il est en revanche
interdit de distribuer, dupliquer, prêter, revendre ou sous-licencier les
fichiers, ou de les déposer sur un serveur public. Une clause interdit aussi la
transmission « pour du service de polices » sans accord écrit ; elle vise les
services qui livrent des polices à d'autres sites, pas un site qui sert ses
propres pages, mais son texte reste ambigu.

Le dépôt est public sur GitHub : y versionner les fichiers reviendrait à les
publier sur un serveur public.

## Options envisagées

1. Versionner les woff2 dans le dépôt : simple, mais contraire à la licence
   tant que le dépôt est public.
2. Rendre le dépôt privé et versionner les fichiers : change la façon dont le
   projet est présenté (certification), pour une question de polices.
3. Télécharger les fichiers officiels au build (`scripts/polices.sh`) dans
   `public/polices/`, ignoré par git, et les servir depuis l'application.

## Décision

Option 3. Seule la machine qui construit (poste de dev, image Docker)
contacte Fontshare, jamais le navigateur d'un visiteur. Les fichiers
variables (`Satoshi-Variable.woff2`, `ClashDisplay-Variable.woff2`) couvrent
toutes les graisses en deux requêtes. La CSP revient à `font-src 'self'` et
`style-src 'self' 'unsafe-inline'`.

## Conséquences

- Positives : aucune donnée de visiteur chez un tiers ; une origine de moins
  dans la CSP ; les polices profitent du cache et de la compression de nginx.
- Négatives, et comment on les contient :
  - Le build de l'image dépend de Fontshare : le script échoue alors (polices
    obligatoires en production), `--build-arg POLICES_OBLIGATOIRES=0` permet
    de construire en police système si Fontshare est en panne.
  - En développement, `pnpm dev` lance le script ; sans réseau il avertit et
    l'interface s'affiche en police système.
  - La version des polices suit celle de Fontshare au moment du build ; le
    script vérifie seulement qu'il reçoit bien des WOFF2.
  - Clause « font serving » : si un doute subsiste pour un usage commercial,
    demander confirmation écrite à Indian Type Foundry.

## Liens

- `apps/web/scripts/polices.sh`, `apps/web/src/styles/polices.css`
- `apps/web/Dockerfile`, `apps/web/nginx.conf.template` (CSP)
- Pages des polices : https://www.fontshare.com/fonts/satoshi,
  https://www.fontshare.com/fonts/clash-display
