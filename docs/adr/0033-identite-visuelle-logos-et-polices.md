# 0033. L'identité visuelle : logos dans le bundle, polices servies par Fontshare

- Statut : accepté ; partie « polices » remplacée par [0034](0034-polices-auto-hebergees.md)
- Date : 2026-12-12
- Décideurs : Nayan

## Contexte et problème

Nayan a fourni l'identité visuelle d'Avant-première : un logo pour le thème
clair, un pour le thème sombre (texte, onde et étoile orange `#FF8232`), un
favicon PNG 512 × 512, et deux polices, Clash Display pour les titres et
Satoshi pour le texte. Il faut décider où vivent les fichiers, comment le bon
logo s'affiche sans saut au chargement, et d'où viennent les polices, alors
que la CSP de nginx n'autorisait jusqu'ici que l'origine de l'application.

## Options envisagées

1. Logos dans `public/brand/` : servis tels quels, sans empreinte dans le nom,
   donc sous le `Cache-Control: no-cache` de la racine.
2. Logos importés depuis `src/assets/brand/` : Vite les empreinte et les copie
   dans `dist/assets/`, servis avec le cache d'un an de `/assets/`.
3. Choix du logo en JavaScript (état du thème) : un rendu possible avec la
   mauvaise version avant que Vue ne monte.
4. Les deux logos dans la page, l'un masqué par la variante `dark:` (liée à
   `html[data-theme]`), plus un petit script bloquant qui pose le thème
   enregistré avant le premier rendu.
5. Polices chargées depuis Fontshare (`api.fontshare.com`, fichiers sur
   `cdn.fontshare.com`), comme demandé.
6. Polices auto-hébergées (fichiers téléchargés depuis Fontshare, licence à
   relire avant) : aucun tiers, mais des fichiers à tenir à jour à la main.

## Décision

Options 2, 4 et 5. Les logos suivent le même chemin que le reste du code
(empreinte, cache long, présents dans l'image Docker sans étape de plus). Les
deux versions sont dans le DOM et le CSS choisit : rien ne dépend du moment où
Vue démarre, et `public/theme.js` (externe, donc permis par `script-src
'self'`) applique le thème clair avant la première peinture. Le viewBox des
SVG est recadré sur le dessin pour que `h-7` à `h-10` donnent la taille
visible. Les polices viennent de Fontshare, qui fournit les graisses
demandées en une feuille ; la CSP s'ouvre à ces deux hôtes seulement
(`style-src https://api.fontshare.com`, `font-src https://cdn.fontshare.com`).
Inter, auto-hébergée jusqu'ici, quitte les dépendances.

## Conséquences

- Positives : un seul composant `AppLogo` partout ; pas de flash de thème ;
  titres (`h1`, `h2`, `h3`) en Clash Display par une règle de base, donc les
  écrans à venir suivent sans classe à ajouter.
- Négatives, et comment on les contient :
  - Le navigateur de chaque visiteur contacte Fontshare (adresse IP transmise
    à un tiers). À mentionner dans les informations RGPD ; si ce n'est pas
    acceptable, l'option 6 se fait sans toucher aux composants (changer le
    `<link>` pour des `@font-face` locaux et refermer la CSP).
  - Si Fontshare ne répond pas, `display=swap` garde le texte lisible en
    police système. Les tests e2e ne dépendent pas des polices.
  - Les deux logos sont téléchargés (environ 40 Ko chacun, en cache un an).

## Liens

- `apps/web/src/shared/ui/AppLogo.vue`, `apps/web/public/theme.js`
- `apps/web/index.html`, `apps/web/nginx.conf.template` (CSP)
- Feuille Fontshare : `https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700&f[]=satoshi@400,500,700&display=swap`
